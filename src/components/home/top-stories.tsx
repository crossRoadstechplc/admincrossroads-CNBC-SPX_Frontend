import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { articlePath } from '@/hooks/paths';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { ArticleSummary, Homepage } from '@/lib/types';

import { Band } from '../screen';
import { articleStory, LeadStory, StoryList } from '../stories';
import { HoverLink } from '../ui/hover-link';
import { SectionTitle } from '../ui/section-title';
import { AppText } from '../ui/text';

/** Five short lines to know today, beside the main story. Without the lines the story takes the full width. */
export function TopStories({ five, story }: { five: Homepage['five']; story: ArticleSummary | null }) {
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const alone = five.length === 0;
  return (
    <Band>
      <View style={[styles.row, desktop && styles.rowDesktop]}>
        {!alone && (
          <View style={desktop && styles.five}>
            <SectionTitle>Today in five</SectionTitle>
            <View style={styles.lines}>
              <StoryList>
                {five.map(({ articleId, line }, index) => (
                  <HoverLink
                    key={articleId}
                    href={articlePath({ id: articleId, title: line })}
                    look={styles.line}
                    render={(color) => (
                      <>
                        <AppText variant="number" color={Colors.primary} style={styles.number}>
                          {index + 1}
                        </AppText>
                        <AppText variant="label" color={color} style={styles.lineText}>
                          {line}
                        </AppText>
                      </>
                    )}
                  />
                ))}
              </StoryList>
            </View>
          </View>
        )}
        {story && (
          <View style={[styles.story, desktop && styles.storyDesktop]}>
            <SectionTitle>Top story</SectionTitle>
            <LeadStory story={articleStory(story)} wide={alone && breakpoint !== 'phone'} large={desktop} />
          </View>
        )}
      </View>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.xl },
  rowDesktop: { flexDirection: 'row', gap: 40 },
  five: { flex: 1 },
  lines: { paddingTop: Spacing.xs },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 14, minHeight: 44 },
  number: { width: 22 },
  lineText: { flex: 1, fontSize: 16, lineHeight: 23, paddingTop: 3 },
  story: { gap: Spacing.md },
  storyDesktop: { flex: 1.9 },
});
