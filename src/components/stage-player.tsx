import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Content } from '@/lib/types';

import { StageStill } from './stage-still';
import { UploadPlayer } from './upload-player';
import { YouTubePlayer } from './youtube-player';

export interface StagePlayerProps {
  video: Content;
  startSeconds: number;
  endSeconds: number | null;
}

/** Android and iOS: a still picture that starts the normal player. The silent loop is on the web only so far. */
export function StagePlayer({ video }: StagePlayerProps) {
  const [playing, setPlaying] = useState(false);
  if (!playing) return <StageStill video={video} onPlay={() => setPlaying(true)} />;
  return (
    <View style={styles.frame}>
      {video.source === 'youtube' && video.youtubeId ? (
        <YouTubePlayer videoId={video.youtubeId} title={video.title} />
      ) : video.videoPath ? (
        <UploadPlayer id={video.id} videoPath={video.videoPath} title={video.title} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ frame: { width: '100%' } });
