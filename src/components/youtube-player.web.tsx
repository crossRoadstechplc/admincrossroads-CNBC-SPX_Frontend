import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { parseYouTubeId } from '@/lib/youtube';

import { Notice } from './ui/notice';

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
/** YouTube's number for a video that is playing. */
const PLAYING = 1;
/** The player answers only once it is ready, so it is asked this often and this many times. */
const ASK_EVERY = 250;
const ASK_TIMES = 60;

function describe(code: number): string {
  // YouTube sends 150 both for missing videos and for ones that may not be embedded.
  if ([100, 101, 150].includes(code)) {
    return 'YouTube will not play this video here. It may be unavailable, private, or not allowed on other sites.';
  }
  return 'This video cannot be played right now. Please try again later.';
}

/** Plays inside the page. Only a validated video ID ever reaches the address. */
export function YouTubePlayer({
  videoId,
  title,
  onPlaying,
  start = false,
}: {
  videoId: string;
  title: string;
  /** Called each time it starts to play. */
  onPlaying?: () => void;
  /** Starts by itself, and takes the keyboard focus. For a player that somebody just asked for. */
  start?: boolean;
}) {
  const id = parseYouTubeId(videoId) === videoId ? videoId : null;
  const frame = useRef<HTMLIFrameElement>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  const playing = useRef(onPlaying);
  useEffect(() => {
    playing.current = onPlaying;
  });

  const asking = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    // Playing is said in two ways, and one of them many times a second.
    let state = -1;
    function change(next: unknown) {
      if (typeof next !== 'number' || next === state) return;
      state = next;
      if (next === PLAYING) playing.current?.();
    }
    function onMessage(event: MessageEvent) {
      if (event.origin !== PLAYER_ORIGIN || event.source !== frame.current?.contentWindow) return;
      if (typeof event.data !== 'string') return;
      try {
        const data = JSON.parse(event.data) as { event?: string; info?: unknown };
        clearInterval(asking.current);
        if (data.event === 'onError') setProblem({ id: id!, text: describe(Number(data.info)) });
        else if (data.event === 'onStateChange') change(data.info);
        else change((data.info as { playerState?: unknown } | null)?.playerState);
      } catch {
        // Not a player message.
      }
    }
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      clearInterval(asking.current);
    };
  }, [id]);

  useEffect(() => {
    // The button that was pressed is gone.
    if (start) frame.current?.focus();
  }, [start]);

  /** Asks the player to tell us about errors and about playing. YouTube shows its own message about errors too. */
  function listen() {
    let times = 0;
    ask();
    clearInterval(asking.current);
    asking.current = setInterval(() => {
      if (++times >= ASK_TIMES) clearInterval(asking.current);
      else ask();
    }, ASK_EVERY);
  }

  function ask() {
    const target = frame.current?.contentWindow;
    target?.postMessage(JSON.stringify({ event: 'listening', id, channel: 'widget' }), PLAYER_ORIGIN);
    for (const name of ['onError', 'onStateChange']) {
      target?.postMessage(
        JSON.stringify({ event: 'command', func: 'addEventListener', args: [name], id, channel: 'widget' }),
        PLAYER_ORIGIN,
      );
    }
  }

  if (!id) return <Notice tone="error">This video cannot be played because its YouTube link is not valid.</Notice>;

  const query = new URLSearchParams({
    playsinline: '1',
    rel: '0',
    enablejsapi: '1',
    ...(start ? { autoplay: '1' } : null),
    origin: typeof window === 'undefined' ? '' : window.location.origin,
  });
  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <iframe
          key={id}
          ref={frame}
          src={`${PLAYER_ORIGIN}/embed/${id}?${query}`}
          title={title}
          onLoad={listen}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
        />
      </View>
      {problem?.id === id && <Notice tone="error">{problem.text}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: Colors.text,
    overflow: 'hidden',
  },
});
