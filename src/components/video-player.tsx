import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import type { Content } from '@/lib/types';

import { Notice } from './ui/notice';
import { UploadPlayer } from './upload-player';
import { YouTubePlayer } from './youtube-player';

/** Plays a video of either kind. Set `active` to false while another page is on top, which stops it. */
export function VideoPlayer({ video, active }: { video: Content; active: boolean }) {
  if (!active) return <View style={styles.away} />;
  if (video.source === 'youtube' && video.youtubeId) return <YouTubePlayer videoId={video.youtubeId} title={video.title} />;
  if (video.videoPath) return <UploadPlayer id={video.id} videoPath={video.videoPath} title={video.title} />;
  return (
    <View style={styles.unplayable}>
      <Notice tone="error">This video cannot be played.</Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  away: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.text },
  unplayable: { padding: Spacing.md },
});
