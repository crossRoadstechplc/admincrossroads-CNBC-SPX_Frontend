import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';

import { Button } from './ui/button';
import { AppText } from './ui/text';

/** An error on a link older than this is treated as an expired link, not a broken video. */
const FRESH_MS = 60_000;

/** Where to go on after the link was renewed. */
interface Resume {
  time: number;
  play: boolean;
}

/** Plays an uploaded file. Its link expires, so a new one is fetched and playback resumes where it was. */
export function UploadPlayer({
  id,
  videoPath,
  title,
  onPlaying,
}: {
  id: string;
  videoPath: string;
  title: string;
  /** Called often while it plays. */
  onPlaying?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fetchedAt = useRef(0);
  const [resume, setResume] = useState<Resume | null>(null);

  useEffect(() => {
    let active = true;
    api.getVideoUrl({ id, videoPath }).then(
      (next) => {
        if (!active) return;
        fetchedAt.current = Date.now();
        setUrl(next);
      },
      (e) => active && setError(errorMessage(e)),
    );
    return () => {
      active = false;
    };
  }, [id, videoPath, attempt]);

  const refetch = useCallback(() => {
    setError(null);
    setUrl(null);
    setAttempt((n) => n + 1);
  }, []);

  function onFail(position: number) {
    if (Date.now() - fetchedAt.current > FRESH_MS) {
      setResume({ time: position, play: position > 0 });
      refetch();
    } else {
      setError('This video cannot be played. The file may be damaged or in a format this device does not support.');
    }
  }

  return (
    <View role="group" aria-label={title} style={styles.frame}>
      {url && !error && (
        <FilePlayer key={url} url={url} resume={resume} onPlaying={onPlaying} onFail={onFail} />
      )}
      {!url && !error && <ActivityIndicator color={Colors.onPrimary} aria-label="Loading video" />}
      {error && (
        <View role="alert" style={styles.error}>
          <AppText variant="label" color={Colors.onPrimary} style={styles.center}>
            {error}
          </AppText>
          <Button label="Try again" variant="secondary" onPress={refetch} />
        </View>
      )}
    </View>
  );
}

/**
 * Gets its link from the start. Giving a player a link later makes expo-video play it at once in browsers, without
 * anyone asking for it.
 */
function FilePlayer({
  url,
  resume,
  onPlaying,
  onFail,
}: {
  url: string;
  resume: Resume | null;
  onPlaying?: () => void;
  onFail: (position: number) => void;
}) {
  const resumed = useRef(false);
  const position = useRef(resume?.time ?? 0);
  const player = useVideoPlayer({ uri: url }, (p) => {
    p.timeUpdateEventInterval = 1;
  });

  // Kept while playing, because the position is gone by the time an error is reported.
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (currentTime > 0) position.current = currentTime;
    // Moving the slider of a paused video changes the time too.
    if (currentTime > 0 && player.playing) onPlaying?.();
  });
  // expo-video's player is a mutable object: setting currentTime is how it seeks.
  /* eslint-disable react-hooks/immutability */
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && resume && !resumed.current) {
      resumed.current = true;
      player.currentTime = resume.time;
      if (resume.play) player.play();
    }
    if (status === 'error') onFail(position.current);
  });
  /* eslint-enable react-hooks/immutability */

  return <VideoView player={player} style={styles.video} contentFit="contain" playsInline nativeControls />;
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Colors.text,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: { width: '100%', height: '100%' },
  error: { padding: Spacing.md, gap: 12, alignItems: 'center' },
  center: { textAlign: 'center', maxWidth: 440 },
});
