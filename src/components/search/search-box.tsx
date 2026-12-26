import type { Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MENU } from '@/constants/menu';
import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';
import { useSearch } from '@/hooks/use-search';
import { useTopics } from '@/hooks/use-topics';
import type { SearchGroup, SearchKind } from '@/lib/types';

import { Button } from '../ui/button';
import { FollowLink } from '../ui/follow-link';
import { Icon } from '../ui/icon';
import { StateBlock } from '../ui/notice';
import { AppText } from '../ui/text';
import { Hit, wordsOf, type FoundPage, type Go } from './search-hit';

const TITLES: Record<SearchKind, string> = {
  stories: 'Stories',
  videos: 'Videos',
  lessons: 'Lessons',
  words: 'Words',
  prices: 'Prices',
  topics: 'Topics and pages',
};
const KINDS = Object.keys(TITLES) as SearchKind[];
/** How many of each kind are shown while all kinds are. */
const FEW = 3;

const PAGES: FoundPage[] = [
  ...MENU.map(({ href, label }): FoundPage => ({ type: 'page', href, name: label })),
  { type: 'page', href: '/privacy', name: 'Privacy policy' },
  { type: 'page', href: '/terms', name: 'Terms of use' },
];

interface Group extends Omit<SearchGroup, 'results'> {
  results: (SearchGroup['results'][number] | FoundPage)[];
}

/** Adds the pages that the server does not know. */
function withPages(groups: SearchGroup[], query: string): Group[] {
  const words = wordsOf(query);
  const pages = PAGES.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
  const known = groups.filter(({ kind, results }) => KINDS.includes(kind) && results.length > 0);
  if (!pages.length) return known;
  const topics = known.find(({ kind }) => kind === 'topics');
  const more: Group = { kind: 'topics', total: (topics?.total ?? 0) + pages.length, results: [...(topics?.results ?? []), ...pages] };
  return [...known.filter((group) => group !== topics), more];
}

// Finds the results in the page for the arrow keys. dataSet is web only and missing from React Native's types.
const HITS = { dataSet: { searchHits: '' } };

/** The box, the kinds and the results. It fills the panel, or stands in a page. */
export function SearchBox({
  initial = '',
  autoFocus,
  inPage,
  go,
  onText,
  onClose,
}: {
  initial?: string;
  autoFocus?: boolean;
  /** Grows with its results instead of scrolling inside. */
  inPage?: boolean;
  go: Go;
  onText?: (text: string) => void;
  onClose?: () => void;
}) {
  const { text, setText, query, enough, answer, current, failed, retry } = useSearch(initial);
  const [wanted, setWanted] = useState<SearchKind | null>(null);
  const root = useRef<ComponentRef<typeof View>>(null);
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  const groups = answer ? withPages(answer.groups, answer.query) : [];
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const only = groups.find(({ kind }) => kind === wanted);
  const shown = only ? [only] : groups;

  // Words from the last time are selected, so that typing replaces them.
  useEffect(() => {
    if (autoFocus) (box.current as unknown as Partial<HTMLInputElement> | null)?.select?.();
  }, [autoFocus]);

  // The arrows move the focus itself, so that Enter, new tabs and screen readers work as on every link.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const area = root.current as unknown as HTMLElement | null;
      const input = box.current as unknown as HTMLInputElement | null;
      const target = event.target as HTMLElement;
      if (!input || !area?.contains(target) || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const links = [...area.querySelectorAll<HTMLElement>('[data-search-hits] a')];
      const at = links.indexOf(target);
      // Browsers empty a search box with Escape, and the words are needed when it is opened again.
      if (event.key === 'Escape' && target === input && onClose) return event.preventDefault();
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const down = event.key === 'ArrowDown';
        if (target === input && !down) return;
        event.preventDefault();
        if (at === 0 && !down) input.focus();
        else links[Math.min(down ? at + 1 : Math.max(at - 1, 0), links.length - 1)]?.focus();
      } else if (event.key === 'Enter' && target === input && current) {
        event.preventDefault();
        links[0]?.focus();
      } else if (at >= 0 && event.key !== ' ' && [...event.key].length === 1) {
        // Typing goes on in the box.
        input.focus();
      }
    };
    // Before the text box, which keeps its keys to itself.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [current, onClose]);

  const status = !current ? '' : total ? `${plural(total, 'result')} for ${query}` : `Nothing found for ${query}`;
  const results = (
    <View {...HITS} style={[styles.results, answer !== null && !current && !failed && styles.old]}>
      {!enough && <Topics go={go} />}
      {failed && (
        <StateBlock
          title={failed.offline ? 'You are offline' : 'The search did not work'}
          message={failed.offline ? undefined : failed.message}
          onRetry={retry}
        />
      )}
      {enough && !failed && !answer && <StateBlock loading />}
      {enough && !failed && answer && !groups.length && (
        <>
          <StateBlock title={`Nothing found for “${answer.query}”`} message="Try a shorter or different word." />
          <Topics go={go} />
        </>
      )}
      {!failed &&
        shown.map((group) => (
          <View key={group.kind} role="region" aria-label={TITLES[group.kind]}>
            <View style={styles.title}>
              <AppText variant="label" level={2} color={Colors.primary}>
                {TITLES[group.kind]}
              </AppText>
            </View>
            {(only ? group.results : group.results.slice(0, FEW)).map((hit, index) => (
              <Hit key={index} hit={hit} query={answer!.query} go={go} />
            ))}
            {only && group.total > group.results.length && (
              <AppText variant="small" style={styles.rest}>
                The first {group.results.length} of {group.total.toLocaleString('en-GB')}
              </AppText>
            )}
          </View>
        ))}
    </View>
  );

  return (
    <View ref={root} role={'search' as 'form'} style={inPage ? styles.page : styles.panel}>
      <View style={styles.head}>
        <Icon name="search" size={20} color={Colors.primary} />
        <TextInput
          ref={box}
          aria-label="Search"
          placeholder="Search"
          placeholderTextColor={Colors.muted}
          value={text}
          onChangeText={(next) => {
            setText(next);
            onText?.(next);
          }}
          maxLength={100}
          inputMode="search"
          enterKeyHint="search"
          submitBehavior="submit"
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          autoFocus={autoFocus}
          style={styles.input}
        />
        {onClose && <Button label="Close" variant="ghost" compact aria-label="Close the search" onPress={onClose} />}
      </View>
      {groups.length > 0 && !failed && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.kinds} contentContainerStyle={styles.kindsInner}>
          <View role="group" aria-label="Show" style={styles.kindsRow}>
            <Button label={`All ${total}`} variant={only ? 'secondary' : 'primary'} pressed={!only} compact onPress={() => setWanted(null)} />
            {groups.map(({ kind, total: count }) => (
              <Button
                key={kind}
                label={`${TITLES[kind]} ${count}`}
                variant={only?.kind === kind ? 'primary' : 'secondary'}
                pressed={only?.kind === kind}
                compact
                onPress={() => setWanted(kind)}
              />
            ))}
          </View>
        </ScrollView>
      )}
      <View role="status" style={styles.hidden}>
        <AppText>{status}</AppText>
      </View>
      {inPage ? (
        results
      ) : (
        // A new answer or another kind starts at the top.
        <ScrollView
          key={`${only?.kind} ${answer?.query}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={styles.scroll}>
          {results}
        </ScrollView>
      )}
    </View>
  );
}

function Topics({ go }: { go: Go }) {
  const { topics } = useTopics();
  if (!topics?.length) return null;
  return (
    <View style={styles.topics}>
      <AppText variant="label" level={2} color={Colors.primary}>
        Topics
      </AppText>
      <View style={styles.chips}>
        {topics.map(({ slug, name }) => {
          const href: Href = { pathname: '/topic/[slug]', params: { slug } };
          return (
            <FollowLink key={slug} href={href} replace={go.replace} onFollow={go.follow(href)}>
              <Button label={name} variant="secondary" role="link" />
            </FollowLink>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexShrink: 1, minHeight: 0 },
  page: { borderWidth: 1, borderColor: Colors.border, borderTopWidth: 4, borderTopColor: Colors.accent },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.sm,
    fontFamily: Fonts.regular,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.text,
  },
  kinds: { flexGrow: 0, flexShrink: 0 },
  kindsInner: { paddingHorizontal: Spacing.md, paddingVertical: 10 },
  kindsRow: { flexDirection: 'row', gap: Spacing.sm },
  scroll: { flexGrow: 0, flexShrink: 1, overscrollBehavior: 'contain' } as object,
  results: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.md },
  old: { opacity: 0.6 },
  title: { marginTop: Spacing.md, paddingBottom: 5, borderBottomWidth: 2, borderBottomColor: Colors.primary },
  rest: { paddingTop: 12 },
  topics: { gap: 12, paddingTop: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
});
