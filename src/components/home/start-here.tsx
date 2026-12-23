import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { LEVELS } from '@/hooks/learn-levels';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Homepage } from '@/lib/types';

import { Band } from '../screen';
import { articleStory, Facts, StoryList } from '../stories';
import { LinkButton } from '../ui/button';
import { HoverLink } from '../ui/hover-link';
import { SectionTitle } from '../ui/section-title';
import { AppText } from '../ui/text';

/** The learning path in short: three levels with their first lessons. */
export function StartHere({ levels }: { levels: Homepage['start'] }) {
  const desktop = useBreakpoint() === 'desktop';
  return (
    <Band tone="surface" label="Start here">
      <SectionTitle action={<LinkButton href="/learn" label="All lessons" variant="secondary" compact />}>
        New to investing? Start here
      </SectionTitle>
      <View style={[styles.levels, desktop && styles.levelsDesktop]}>
        {levels.map(({ level, articles }) => (
          <View key={level} style={[styles.level, desktop && styles.levelDesktop]}>
            <View style={styles.head}>
              <View style={styles.step}>
                <AppText variant="number" color={Colors.onPrimary}>
                  {LEVELS[level].step}
                </AppText>
              </View>
              <View style={styles.headText}>
                <AppText variant="headline" level={3} color={Colors.primary}>
                  {LEVELS[level].name}
                </AppText>
                <AppText variant="small">{LEVELS[level].text}</AppText>
              </View>
            </View>
            <StoryList>
              {articles.map((article) => {
                const story = articleStory(article);
                return (
                  <HoverLink
                    key={article.id}
                    href={story.href}
                    look={styles.lesson}
                    render={(color) => (
                      <>
                        <AppText variant="headlineSmall" color={color}>
                          {story.title}
                        </AppText>
                        <Facts story={story} />
                      </>
                    )}
                  />
                );
              })}
            </StoryList>
          </View>
        ))}
      </View>
    </Band>
  );
}

const styles = StyleSheet.create({
  levels: { gap: Spacing.md },
  levelsDesktop: { flexDirection: 'row', gap: Spacing.lg },
  level: { backgroundColor: Colors.background, padding: Spacing.md, gap: Spacing.sm },
  levelDesktop: { flex: 1, padding: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: Spacing.sm },
  step: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  headText: { flex: 1 },
  lesson: { gap: 6, paddingVertical: 14, minHeight: 44 },
});
