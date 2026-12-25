import type { TopicSlug } from '@/lib/types';

export interface YouTubeVideoProps {
  videoId: string;
  title: string;
  /** Chooses the drawing for a video without a picture. */
  topic: TopicSlug | null;
  onPlaying: () => void;
}
