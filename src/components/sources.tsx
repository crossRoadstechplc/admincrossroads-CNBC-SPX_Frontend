import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { ArticleSource } from '@/lib/types';

import { TextLink } from './legal';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';

/** "Source: Addis Fortune, Birr Metrics". Empty without sources, which an older server does not send at all. */
export function sourceNames(sources: ArticleSource[] | undefined): string {
  return sources?.length ? `Source: ${[...new Set(sources.map(({ name }) => name))].join(', ')}` : '';
}

/** Where a story comes from, with links to the original stories. */
export function Sources({ sources }: { sources: ArticleSource[] | undefined }) {
  if (!sources?.length) return null;
  return (
    <View style={styles.wrap}>
      <SectionTitle>Sources</SectionTitle>
      <View role="list" style={styles.list}>
        {sources.map(({ name, url }, index) => (
          <View key={index} role="listitem">
            <AppText>
              Source: {url?.startsWith('https://') ? <TextLink href={url as Href}>{name}</TextLink> : name}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  list: { gap: Spacing.sm },
});
