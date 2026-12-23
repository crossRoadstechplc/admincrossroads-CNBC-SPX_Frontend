import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import type { Content } from '@/lib/types';

import { Picture } from './thumbnail';
import { Icon } from './ui/icon';
import { AppText } from './ui/text';

/** The featured video's picture. Pressing it plays the video in the same place. There is no player underneath. */
export function StageStill({ video, onPlay }: { video: Content; onPlay?: () => void }) {
  return (
    <Pressable role="button" aria-label={`Play video: ${video.title}`} onPress={onPlay}>
      <Picture youtubeId={video.source === 'youtube' ? video.youtubeId : null} topic={video.topic} large />
      <View style={styles.play}>
        <Icon name="play" size={24} color={Colors.primary} />
        <AppText variant="label" color={Colors.primary}>
          Play video
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  play: {
    position: 'absolute',
    left: Spacing.md,
    bottom: Spacing.md,
    minHeight: 48,
    paddingLeft: 12,
    paddingRight: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accent,
  },
});
