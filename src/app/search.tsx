import { useLocalSearchParams, useRouter } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { hiddenMeta } from '@/components/seo/meta';
import { articleStory, StoryList, StoryRow, videoStory } from '@/components/stories';
import { Button, LinkButton } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { HoverLink } from '@/components/ui/hover-link';
import { StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { TermItem } from '@/components/word-list';
import { Colors, Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { useTopics } from '@/hooks/use-topics';
import { api } from '@/lib/api';
import type { SearchResult } from '@/lib/types';

export function generateMetadata(): Metadata {
  return hiddenMeta('Search');
}

const MIN = 2;

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string | string[] }>();
  const query = (Array.isArray(q) ? q[0] : (q ?? '')).trim();
  // The address decides what was searched for, so the back button and shared links work.
  return <Search key={query} query={query} />;
}

function Search({ query }: { query: string }) {
  const router = useRouter();
  const phone = useBreakpoint() === 'phone';
  const [text, setText] = useState(query);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const next = text.trim();
    if ([...next].length < MIN) return setError(`Type at least ${MIN} letters.`);
    setError(null);
    if (next !== query) router.setParams({ q: next });
  }

  return (
    <Screen title={query ? `Search: ${query}` : 'Search'} width="reading">
      <SectionTitle level={1}>Search</SectionTitle>
      <View role={'search' as 'form'} style={styles.form}>
        <View style={styles.field}>
          <Field
            label="Search videos, stories, lessons and words"
            value={text}
            onChangeText={setText}
            onSubmitEditing={submit}
            error={error}
            inputMode="search"
            enterKeyHint="search"
            submitBehavior="submit"
            maxLength={100}
            autoCorrect={false}
            autoFocus={!query}
          />
        </View>
        <View style={!phone && styles.button}>
          <Button label="Search" icon={<Icon name="search" color={Colors.onPrimary} />} onPress={submit} />
        </View>
      </View>
      {query ? <Results query={query} /> : <Topics />}
    </Screen>
  );
}

function Topics() {
  const { topics } = useTopics();
  if (!topics?.length) return null;
  return (
    <View style={styles.topics}>
      <AppText variant="label">Or choose a topic</AppText>
      <View style={styles.chips}>
        {topics.map(({ slug, name }) => (
          <LinkButton key={slug} href={{ pathname: '/topic/[slug]', params: { slug } }} label={name} variant="secondary" />
        ))}
      </View>
    </View>
  );
}

const idOf = (result: SearchResult) =>
  result.type === 'article' ? result.article.id : result.type === 'video' ? result.video.id : result.term.id;

function Results({ query }: { query: string }) {
  const { status, data, error, retry } = useLoad(useCallback(() => api.search(query), [query]));
  const phone = useBreakpoint() === 'phone';
  if (status === 'loading') return <StateBlock loading />;
  if (status === 'error') return <StateBlock title="The search did not work" message={error} onRetry={retry} />;
  if (!data.length) {
    return (
      <>
        <StateBlock title={`Nothing found for “${query}”`} message="Check the spelling, or try a shorter or different word." />
        <Topics />
      </>
    );
  }
  return (
    <View style={styles.results}>
      <AppText variant="small" role="status">
        {plural(data.length, 'result')} for “{query}”
      </AppText>
      <StoryList>
        {data.map((result) =>
          result.type === 'term' ? (
            <HoverLink
              key={idOf(result)}
              href={{ pathname: '/learn', params: { word: result.term.term } }}
              look={styles.term}
              render={(color) => (
                <>
                  <AppText variant="kicker">Word to know</AppText>
                  <TermItem term={result.term} color={color} />
                </>
              )}
            />
          ) : (
            <StoryRow
              key={idOf(result)}
              story={result.type === 'article' ? articleStory(result.article) : videoStory(result.video)}
              large={!phone}
            />
          ),
        )}
      </StoryList>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { flexGrow: 1, flexShrink: 1, flexBasis: 280 },
  // Lines up with the box, below its label.
  button: { paddingTop: 26 },
  topics: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  results: { gap: Spacing.sm },
  term: { gap: Spacing.xs, paddingVertical: Spacing.md },
});
