import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Term } from '@/lib/types';

import { Field } from './ui/field';
import { SampleTag } from './ui/sample-tag';
import { AppText } from './ui/text';

/** One word and what it means. */
export function TermItem({ term, color }: { term: Term; color?: string }) {
  return (
    <View style={styles.term}>
      <View style={styles.word}>
        <AppText variant="headlineSmall" color={color} style={styles.shrink}>
          {term.term}
        </AppText>
        {term.isSample && <SampleTag />}
      </View>
      <AppText variant="small" color={Colors.text}>
        {term.meaning}
      </AppText>
    </View>
  );
}

const letterOf = (term: Term) => {
  const letter = term.term.trim().charAt(0).toLocaleUpperCase('en');
  return /\p{L}/u.test(letter) ? letter : '#';
};

/** All words from A to Z, with a filter. */
export function WordList({ terms, initialFilter = '' }: { terms: Term[]; initialFilter?: string }) {
  const [filter, setFilter] = useState(initialFilter);
  const desktop = useBreakpoint() === 'desktop';
  const wanted = filter.trim().toLocaleLowerCase('en');
  const found = terms
    .filter((term) => !wanted || `${term.term} ${term.meaning}`.toLocaleLowerCase('en').includes(wanted))
    .sort((a, b) => a.term.localeCompare(b.term, 'en'));
  const letters = [...new Set(found.map(letterOf))];

  return (
    <View style={styles.wrap}>
      <View style={styles.filter}>
        <Field label="Find a word" value={filter} onChangeText={setFilter} autoCorrect={false} autoCapitalize="none" />
      </View>
      <AppText variant="small" role="status">
        {found.length === 0
          ? 'No words match. Try fewer letters.'
          : `${found.length} ${found.length === 1 ? 'word' : 'words'}`}
      </AppText>
      {letters.map((letter) => (
        <View key={letter} style={[styles.group, desktop && styles.groupDesktop]}>
          <AppText variant="titleSmall" level={3} color={Colors.primary} style={styles.letter}>
            {letter}
          </AppText>
          <View style={[styles.words, desktop && styles.wordsDesktop]}>
            {found
              .filter((term) => letterOf(term) === letter)
              .map((term) => (
                <View key={term.id} style={desktop && styles.half}>
                  <TermItem term={term} />
                </View>
              ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  filter: { maxWidth: 420 },
  group: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.md, gap: Spacing.sm },
  groupDesktop: { flexDirection: 'row' },
  letter: { width: 64 },
  words: { gap: Spacing.md },
  wordsDesktop: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.xl },
  half: { width: '47%' },
  term: { gap: 2 },
  word: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  shrink: { flexShrink: 1 },
});
