import { YouTubePlayer } from './youtube-player';
import type { YouTubeVideoProps } from './youtube-video-types';

/** Android and iOS: YouTube's player straight away. */
export function YouTubeVideo({ videoId, title, onPlaying }: YouTubeVideoProps) {
  return <YouTubePlayer videoId={videoId} title={title} onPlaying={onPlaying} />;
}
