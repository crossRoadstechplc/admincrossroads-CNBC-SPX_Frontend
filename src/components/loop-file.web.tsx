import { useEffect, useRef, useState } from 'react';

import { api } from '@/lib/api';
import type { Content } from '@/lib/types';

import type { LoopProps } from './loop-types';

/** An error on a link older than this is treated as an expired link, not a broken video. */
const FRESH_MS = 60_000;

/** Repeats one part of an uploaded video. */
export function FileLoop({
  video,
  title,
  start,
  end,
  play,
  muted,
  onState,
  onRefused,
}: LoopProps & { video: Content }) {
  const element = useRef<HTMLVideoElement>(null);
  const [link, setLink] = useState<{ url: string; at: number } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { id, videoPath } = video;

  useEffect(() => {
    let active = true;
    api.getVideoUrl({ id, videoPath }).then(
      (url) => active && setLink({ url, at: Date.now() }),
      () => active && onRefused(),
    );
    return () => {
      active = false;
    };
  }, [id, videoPath, attempt, onRefused]);

  const url = link?.url;
  useEffect(() => {
    const target = element.current;
    if (!target || !url) return;
    if (!play) return target.pause();
    let active = true;
    // The browser says no here when it does not allow a video to start by itself.
    target.play().catch((error: unknown) => {
      if (active && error instanceof Error && error.name === 'NotAllowedError') onRefused();
    });
    return () => {
      active = false;
    };
  }, [play, url, onRefused]);

  // React leaves `muted` out of the page it draws, so it is set on the element too.
  useEffect(() => {
    if (element.current) element.current.muted = muted;
  }, [muted, url]);

  function repeat(target: HTMLVideoElement) {
    target.currentTime = start;
    if (play) void target.play().catch(() => {});
  }

  return (
    <video
      ref={element}
      src={url}
      aria-label={title}
      muted
      playsInline
      preload="auto"
      style={{ width: '100%', height: '100%', display: 'block', objectFit: 'contain' }}
      onLoadedMetadata={({ currentTarget }) => {
        if (start > 0 && start < currentTarget.duration) currentTarget.currentTime = start;
      }}
      onTimeUpdate={({ currentTarget }) => {
        if (end !== null && currentTarget.currentTime >= end - 0.3) repeat(currentTarget);
      }}
      onEnded={({ currentTarget }) => repeat(currentTarget)}
      onPlaying={() => onState({ playing: true })}
      onPause={() => onState({ playing: false })}
      onError={() => {
        if (link && Date.now() - link.at > FRESH_MS) setAttempt((n) => n + 1);
        else if (link) onRefused();
      }}
    />
  );
}
