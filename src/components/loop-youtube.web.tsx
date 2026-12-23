import { useEffect, useRef } from 'react';

import type { LoopProps } from './loop-types';

/** The part of YouTube's IFrame Player API that is used here. */
interface Player {
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  destroy(): void;
}
interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      videoId: string;
      width: string;
      height: string;
      playerVars: Record<string, string | number>;
      events: Record<string, (event: { target: Player; data?: number }) => void>;
    },
  ) => Player;
}
type ApiWindow = Window & { YT?: Partial<YouTubeApi>; onYouTubeIframeAPIReady?: () => void };

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
const TICK_MS = 100;
/** Goes back this long before the end, so that nothing after it is ever shown. */
const MARGIN = 0.25;
const SEEK_MS = 4_000;
/** For when nothing happens at all. A browser that refuses says so itself, much sooner. */
const START_TIMEOUT_MS = 25_000;

let loading: Promise<YouTubeApi> | null = null;

function loadApi(): Promise<YouTubeApi> {
  const target = window as ApiWindow;
  if (target.YT?.Player) return Promise.resolve(target.YT as YouTubeApi);
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    const before = target.onYouTubeIframeAPIReady;
    target.onYouTubeIframeAPIReady = () => {
      before?.();
      resolve(target.YT as YouTubeApi);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('The YouTube player could not be loaded'));
    };
    document.head.append(script);
  });
  return loading;
}

/** Repeats one part of a YouTube video in YouTube's own player, with its controls and logo as they are. */
export function YouTubeLoop({ id, ...props }: LoopProps & { id: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const latest = useRef(props);
  /** When we last paused it ourselves, to tell that apart from someone pressing YouTube's button. */
  const pausedByUs = useRef(0);
  const mutedByUs = useRef(0);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let gone = false;
    let ready: Player | null = null;
    let state = -1;
    let started = false;
    let waited = 0;
    let jumpedAt = 0;
    let cleanup = () => {};
    // YouTube replaces the element it gets, so it gets one that React does not know about.
    const slot = document.createElement('div');
    holder.current?.append(slot);
    const refuse = () => !gone && latest.current.onRefused();

    loadApi().then((api) => {
      if (gone) return;
      const { start, title } = latest.current;
      const created = new api.Player(slot, {
        host: 'https://www.youtube-nocookie.com',
        videoId: id,
        width: '100%',
        height: '100%',
        // No `end` here: YouTube forgets it after the first repeat, so the timer below keeps to it.
        playerVars: {
          autoplay: latest.current.play ? 1 : 0,
          mute: 1,
          playsinline: 1,
          rel: 0,
          start: Math.floor(start),
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (gone) return;
            ready = target;
            player.current = target;
            holder.current?.querySelector('iframe')?.setAttribute('title', title);
            if (latest.current.muted) target.mute();
            else target.unMute();
            if (latest.current.play) target.playVideo();
          },
          onStateChange: ({ target, data = -1 }) => {
            if (gone) return;
            state = data;
            const { start: from, play, onState } = latest.current;
            if (data === ENDED) {
              jumpedAt = Date.now();
              target.seekTo(from, true);
              if (play) target.playVideo();
            } else if (data === PLAYING) {
              started = true;
              onState(play ? { playing: true } : { playing: true, wanted: true });
            } else if (data === PAUSED) {
              const ours = !play || Date.now() - pausedByUs.current < 1500;
              onState(ours ? { playing: false } : { playing: false, wanted: false });
            }
          },
          onAutoplayBlocked: refuse,
          onError: refuse,
        },
      });
      player.current = null;
      ready = null;
      cleanup = () => created.destroy();
    }, refuse);

    const timer = setInterval(() => {
      const { start, end, play, muted, onState } = latest.current;
      if (!started && play && state !== BUFFERING && (waited += TICK_MS) >= START_TIMEOUT_MS) {
        waited = -Infinity;
        refuse();
      }
      if (!ready) return;
      if (state === PLAYING) {
        const time = ready.getCurrentTime();
        const outside = (end !== null && time >= end - MARGIN) || time < start - 1;
        // A jump takes a moment to load, and asking again meanwhile would start it over.
        if (!outside) jumpedAt = 0;
        else if (Date.now() - jumpedAt > SEEK_MS) {
          jumpedAt = Date.now();
          ready.seekTo(start, true);
        }
      }
      const silent = ready.isMuted();
      if (started && silent !== muted && Date.now() - mutedByUs.current > 1500) onState({ muted: silent });
    }, TICK_MS);

    return () => {
      gone = true;
      clearInterval(timer);
      player.current = null;
      try {
        cleanup();
      } catch {
        // It was still being set up. Its element goes below.
      }
      slot.remove();
    };
  }, [id]);

  const { play, muted } = props;
  useEffect(() => {
    if (!player.current) return;
    if (play) {
      player.current.playVideo();
    } else {
      pausedByUs.current = Date.now();
      player.current.pauseVideo();
    }
  }, [play]);
  useEffect(() => {
    mutedByUs.current = Date.now();
    if (muted) player.current?.mute();
    else player.current?.unMute();
  }, [muted]);

  return <div ref={holder} style={{ width: '100%', height: '100%' }} />;
}
