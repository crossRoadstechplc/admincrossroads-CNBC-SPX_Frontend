import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';

import { Notice } from './ui/notice';
import { UploadPlayer } from './upload-player';
import { YouTubeVideo } from './youtube-video';

/** Plays a video of either kind and counts the view. Set `active` to false while another page is on top, which stops it. */
export function VideoPlayer({ video, active }: { video: Content; active: boolean }) {
  /** Stays while another page is on top, so that one visit counts once. */
  const counted = useRef<string | null>(null);
  function count() {
    if (counted.current === video.id || video.visibility !== 'public') return;
    counted.current = video.id;
    api.recordView(video.id).catch(() => {}); // The video plays all the same.
  }

  if (!active) return <View style={styles.away} />;
  if (video.source === 'youtube' && video.youtubeId) {
    return <YouTubeVideo key={video.id} videoId={video.youtubeId} title={video.title} topic={video.topic} onPlaying={count} />;
  }
  if (video.videoPath) {
    return <UploadPlayer id={video.id} videoPath={video.videoPath} title={video.title} onPlaying={count} />;
  }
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
