import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { TextLink } from '@/components/legal';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';
import type { ArticleSource, DraftFact } from '@/lib/types';

import { isWebAddress } from './format-text';
import { Tag } from './bits';
import { Section } from './page';

/** A link to a page of somebody else, or only its name when the address is not a safe one. */
function Outside({ name, url }: { name: string; url: string | null }) {
  return url && isWebAddress(url) ? <TextLink href={url as Href}>{name}</TextLink> : name;
}

/** The stories that a draft is based on, and what it says beside the words it rests on. */
export function FactCheck({ sources, facts }: { sources: ArticleSource[]; facts: DraftFact[] }) {
  const open = facts.filter((fact) => !fact.confirmed).length;
  return (
    <>
      <Section title="Original stories" intro="Each one opens in a new tab.">
        {sources.length === 0 && <AppText variant="small">No sources.</AppText>}
        <View role="list" style={styles.list}>
          {sources.map((source, index) => (
            <View key={index} role="listitem">
              <AppText>
                <Outside {...source} />
              </AppText>
              {source.url && (
                <AppText variant="meta" numberOfLines={2} style={styles.address}>
                  {source.url.replace(/^https:\/\//, '')}
                </AppText>
              )}
            </View>
          ))}
        </View>
      </Section>
      <Section
        title="Check these facts"
        intro={
          facts.length === 0
            ? undefined
            : open
              ? `${plural(open, 'fact')} could not be found word for word in the original story. Check ${open === 1 ? 'it' : 'them'} with extra care.`
              : 'The quotes were found word for word in the original stories.'
        }>
        {facts.length === 0 && <AppText variant="small">There is no list of facts for this draft. Compare it with the original stories.</AppText>}
        <View role="list" style={styles.facts}>
          {facts.map((fact, index) => (
            <View key={index} role="listitem" style={[styles.fact, !fact.confirmed && styles.open]}>
              {!fact.confirmed && <Tag tone="warning">Not confirmed</Tag>}
              <AppText variant="label">{fact.statement}</AppText>
              {fact.quote !== '' && <AppText variant="small">“{fact.quote}”</AppText>}
              <AppText variant="small">
                <Outside name={fact.sourceName} url={fact.sourceUrl} />
              </AppText>
            </View>
          ))}
        </View>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  address: { overflowWrap: 'anywhere' } as object,
  facts: { gap: 12 },
  fact: { gap: Spacing.xs, borderLeftWidth: 4, borderLeftColor: Colors.border, paddingLeft: 12 },
  open: { borderLeftColor: Colors.destructiveStrong },
});
