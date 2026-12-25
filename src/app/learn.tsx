import { useLocalSearchParams } from 'expo-router';
import type { LoaderFunction, Metadata } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { FirstData } from '@/components/first-data';
import { Band, Screen } from '@/components/screen';
import { pageMeta } from '@/components/seo/meta';
import { articleStory, Facts, StoryList } from '@/components/stories';
import { Picture } from '@/components/thumbnail';
import { HoverLink } from '@/components/ui/hover-link';
import { StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { WordList } from '@/components/word-list';
import { Colors, Spacing } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { LEVELS } from '@/hooks/learn-levels';
import { firstData } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { ArticleSummary, LearnLevel, Term } from '@/lib/types';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Learn',
    description: 'Money, shares and markets explained in plain words, one step at a time, with a word list from A to Z.',
    path: '/learn',
  });
}

interface Lessons {
  path: { level: LearnLevel; articles: ArticleSummary[] }[];
  terms: Term[];
}

export const loader: LoaderFunction<First<Lessons>> = (request) =>
  firstData(request, null, async () => {
    const [path, terms] = await Promise.all([api.getLearnPath(), api.listTerms()]);
    return { path, terms };
  });

export default function LearnScreen() {
  return <FirstData<Lessons>>{(first) => <Learn first={first} />}</FirstData>;
}

function Learn({ first }: { first: Answer<Lessons> | null }) {
  const { word } = useLocalSearchParams<{ word?: string }>();
  const path = useLoad(useCallback(() => api.getLearnPath(), []), first && { data: first.data.path });
  const terms = useLoad(useCallback(() => api.listTerms(), []), first && { data: first.data.terms });
  const levels = path.data?.filter(({ articles }) => articles.length > 0) ?? [];
  const words = (
    <Band key="words" tone="surface" label="Words from A to Z">
      <SectionTitle>Words from A to Z</SectionTitle>
      {terms.status === 'loading' && <StateBlock loading />}
      {terms.status === 'error' && (
        <StateBlock title="The words could not be loaded" message={terms.error} onRetry={terms.retry} />
      )}
      {terms.status === 'ready' &&
        (terms.data.length ? (
          <WordList key={word} terms={terms.data} initialFilter={word} />
        ) : (
          <StateBlock title="No words yet" message="Explained words will appear here." />
        ))}
    </Band>
  );
  const lessons = (
    <Band key="lessons" label="Lessons">
      {path.status === 'loading' && <StateBlock loading />}
      {path.status === 'error' && (
        <StateBlock title="The lessons could not be loaded" message={path.error} onRetry={path.retry} />
      )}
      {path.status === 'ready' && levels.length === 0 && (
        <StateBlock title="No lessons yet" message="Lessons will appear here." />
      )}
      {levels.map(({ level, articles }) => (
        <Level key={level} level={level} articles={articles} />
      ))}
    </Band>
  );
  return (
    <Screen
      title="Learn"
      width="full"
      top={<PageIntro title="Learn" text="Money and markets in plain words. Start at step 1, or go to the step that suits you." />}>
      {/* Someone who came for one word sees the words first. */}
      {word ? [words, lessons] : [lessons, words]}
    </Screen>
  );
}

function Level({ level, articles }: { level: LearnLevel; articles: ArticleSummary[] }) {
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const { step, name, text } = LEVELS[level];
  return (
    <View style={[styles.level, desktop && styles.levelDesktop]}>
      <View style={[styles.head, desktop && styles.headDesktop]}>
        <View style={styles.step}>
          <AppText variant="number" color={Colors.onPrimary}>
            {step}
          </AppText>
        </View>
        <View style={!desktop && styles.fill}>
          <AppText variant="titleSmall" level={2} color={Colors.primary}>
            {name}
          </AppText>
          <AppText color={Colors.muted}>{text}</AppText>
        </View>
      </View>
      <View style={desktop && styles.fill}>
        <StoryList>
          {articles.map((article, index) => {
            const story = articleStory(article);
            return (
              <HoverLink
                key={article.id}
                href={story.href}
                look={styles.lesson}
                render={(color) => (
                  <>
                    <AppText variant="headline" color={Colors.muted} style={styles.count}>
                      {index + 1}
                    </AppText>
                    <View style={styles.lessonText}>
                      <AppText variant="headline" level={3} color={color}>
                        {story.title}
                      </AppText>
                      {story.text && <AppText variant="small">{story.text}</AppText>}
                      <Facts story={story} />
                    </View>
                    {breakpoint !== 'phone' && (
                      <View style={styles.picture}>
                        <Picture {...story.picture} topic={story.topic} seed={story.id} />
                      </View>
                    )}
                  </>
                )}
              />
            );
          })}
        </StoryList>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  level: { gap: Spacing.md, borderTopWidth: 4, borderTopColor: Colors.primary, paddingTop: Spacing.lg, paddingBottom: Spacing.md },
  levelDesktop: { flexDirection: 'row', gap: 48 },
  head: { flexDirection: 'row', gap: Spacing.md },
  headDesktop: { width: 300, flexDirection: 'column' },
  step: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  lesson: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md },
  count: { width: 24 },
  lessonText: { flex: 1, gap: 6 },
  picture: { width: 160 },
});
