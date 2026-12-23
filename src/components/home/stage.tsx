import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Content, Homepage } from '@/lib/types';

import { Band } from '../screen';
import { StagePlayer } from '../stage-player';
import { StoryList, StoryRow, summary, videoStory } from '../stories';
import { LinkButton } from '../ui/button';
import { SampleTag } from '../ui/sample-tag';
import { AppText } from '../ui/text';

/** The featured video, playing by itself without sound, with its words and the next videos beside it. */
export function Stage({ stage, next }: { stage: NonNullable<Homepage['stage']>; next: Content[] }) {
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const { video } = stage;
  // Videos often have a caption that only repeats the title.
  const text = summary({ title: stage.headline || video.title }, [stage.summary]);
  return (
    <Band tone="navy" label="Featured video">
      <View style={[styles.stage, desktop && styles.stageDesktop]}>
        <View style={desktop && styles.player}>
          <StagePlayer key={video.id} video={video} startSeconds={stage.startSeconds} endSeconds={stage.endSeconds} />
        </View>
        <View style={[styles.side, desktop && styles.sideDesktop]}>
          <View style={styles.words}>
            <View style={styles.label}>
              <AppText variant="kicker" color={Colors.accent}>
                Featured video
              </AppText>
              {video.isSample && <SampleTag onNavy />}
            </View>
            <AppText variant="titleSmall" level={2} color={Colors.onPrimary} numberOfLines={5}>
              {stage.headline || video.title}
            </AppText>
            {text ? (
              <AppText color={Colors.mutedOnPrimary} numberOfLines={3}>
                {text}
              </AppText>
            ) : null}
            <View style={styles.button}>
              <LinkButton
                href={{ pathname: '/watch/[id]', params: { id: video.id } }}
                label="Watch full video"
                variant="accent"
              />
            </View>
          </View>
          {next.length > 0 && (
            <View style={styles.next}>
              <AppText variant="label" level={3} color={Colors.mutedOnPrimary}>
                Next videos
              </AppText>
              <StoryList onNavy>
                {next.map((item) => (
                  <StoryRow key={item.id} story={videoStory(item)} onNavy large={breakpoint === 'tablet'} />
                ))}
              </StoryList>
            </View>
          )}
        </View>
      </View>
    </Band>
  );
}

const styles = StyleSheet.create({
  stage: { gap: Spacing.lg },
  stageDesktop: { flexDirection: 'row', gap: Spacing.xl },
  player: { flex: 1.9 },
  side: { gap: Spacing.lg },
  sideDesktop: { flex: 1, justifyContent: 'space-between' },
  words: { gap: 12 },
  label: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  button: { alignSelf: 'flex-start', paddingTop: Spacing.xs },
  next: { borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary, paddingTop: 12 },
});
