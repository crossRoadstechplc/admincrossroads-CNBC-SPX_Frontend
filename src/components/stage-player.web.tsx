import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import type { Content } from '@/lib/types';
import { parseYouTubeId } from '@/lib/youtube';

import { FileLoop } from './loop-file.web';
import type { LoopProps, LoopState } from './loop-types';
import { YouTubeLoop } from './loop-youtube.web';
import { StageStill } from './stage-still';
import { Button } from './ui/button';
import { Icon } from './ui/icon';
import { AppText } from './ui/text';

interface StagePlayerProps {
  video: Content;
  startSeconds: number;
  endSeconds: number | null;
}

/** People who asked their device for less movement or less data get the still picture until they press play. */
function prefersStill(): boolean {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  return (
    connection?.saveData === true ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(prefers-reduced-data: reduce)').matches
  );
}

/**
 * The featured video on repeat, silent until someone turns the sound on. The buttons sit under the player, because
 * YouTube does not allow anything on top of it.
 */
export function StagePlayer({ video, startSeconds, endSeconds }: StagePlayerProps) {
  const focused = useIsFocused();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const [mode, setMode] = useState<'still' | 'live'>('still');
  const [wanted, setWanted] = useState(true);
  const [near, setNear] = useState(true);
  const [awake, setAwake] = useState(true);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  /** Someone pressed play, so the player stays even when the browser refuses to start it by itself. */
  const pressed = useRef(false);

  // The server and the first drawing show the still picture. Only the browser knows whether it may move.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!prefersStill()) setMode('live');
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Stops once most of it is scrolled away, and carries on when it is back.
  useEffect(() => {
    const element = frame.current as unknown as HTMLElement | null;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5) setNear(true);
        else if (entry.intersectionRatio < 0.25) {
          setNear(false);
          setMuted(true); // So that it never starts again with sound by itself.
        }
      },
      { threshold: [0, 0.25, 0.5] },
    );
    observer.observe(element);
    const onVisibility = () => {
      setAwake(!document.hidden);
      if (document.hidden) setMuted(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const onState = useCallback((state: LoopState) => {
    if (state.playing !== undefined) setPlaying(state.playing);
    // The person used the player's own buttons.
    if (state.wanted !== undefined) setWanted(state.wanted);
    if (state.muted !== undefined) setMuted(state.muted);
  }, []);
  const youtubeId = video.source === 'youtube' && video.youtubeId ? parseYouTubeId(video.youtubeId) : null;
  const onRefused = useCallback(() => {
    // YouTube's player says itself what is wrong, or has its own play button.
    if (!(pressed.current && youtubeId)) setMode('still');
  }, [youtubeId]);
  const playable = Boolean(youtubeId || (video.source === 'upload' && video.videoPath));
  // Another page on top of this one stops it for good, and coming back starts it again.
  const live = mode === 'live' && focused && playable;
  useEffect(() => {
    if (!live) return;
    return () => {
      setPlaying(false);
      setMuted(true);
    };
  }, [live]);
  const loop: LoopProps = {
    title: video.title,
    start: startSeconds,
    end: endSeconds !== null && endSeconds > startSeconds ? endSeconds : null,
    play: wanted && near && awake,
    muted,
    onState,
    onRefused,
  };

  return (
    <View style={styles.wrap}>
      <View ref={frame} style={styles.frame}>
        {!live ? (
          <StageStill
            video={video}
            onPlay={() => {
              pressed.current = true;
              setWanted(true);
              setMode('live');
            }}
          />
        ) : youtubeId ? (
          <YouTubeLoop key={youtubeId} id={youtubeId} {...loop} />
        ) : (
          <FileLoop key={video.id} video={video} {...loop} />
        )}
      </View>
      <View style={styles.controls}>
        {live ? (
          <>
            <Button
              label={wanted ? 'Pause' : 'Play'}
              variant="outline"
              icon={<Icon name={wanted ? 'pause' : 'play'} color={Colors.onPrimary} />}
              onPress={() => setWanted(!wanted)}
            />
            <Button
              label={muted ? 'Turn sound on' : 'Turn sound off'}
              variant="outline"
              icon={<Icon name={muted ? 'muted' : 'sound'} color={Colors.onPrimary} />}
              onPress={() => setMuted(!muted)}
            />
            <AppText variant="small" color={Colors.mutedOnPrimary} style={styles.note}>
              {playing ? (muted ? 'Playing on repeat without sound' : 'Playing on repeat') : ''}
            </AppText>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.text, overflow: 'hidden' },
  controls: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  note: { marginLeft: Spacing.xs },
});
