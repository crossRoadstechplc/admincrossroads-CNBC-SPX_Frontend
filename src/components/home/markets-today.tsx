import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { MarketGroup, PriceKind } from '@/lib/types';

import { bankKey, banksOf, BankTabs, type Banks } from '../bank-tabs';
import { groupNote, groupSource, inOrder, PRICE_GROUPS } from '../price-parts';
import { Band } from '../screen';
import { LinkButton } from '../ui/button';
import { HoverLink } from '../ui/hover-link';
import { SectionTitle } from '../ui/section-title';
import { AppText } from '../ui/text';
import { BankPanes } from './bank-panes';
import { marketWords } from './market-words';
import { PriceTable } from './price-table';

/** Below this width of the section there is room for one card only. */
const ONE_CARD = 860;

function linkOf(group: MarketGroup, bank?: Banks[number]): { label: string; href: Href } {
  const { kind, total, items } = group;
  const place = (params: object): Href => ({ pathname: '/market-data', params: { prices: kind, ...params } });
  // Without tabs there, the banks are in the first currency.
  if (kind === 'currency') return { label: 'Compare all banks', href: place(bank ? { bank: bankKey(bank) } : { price: items[0].id }) };
  if (kind === 'commodity') return { label: 'All commodities', href: place({}) };
  return { label: total > 1 ? `All ${total} companies` : 'More about this company', href: place({}) };
}

/** Currencies, commodities and shares beside each other, or one of them at a time where there is less room. */
export function MarketsToday({ groups: all }: { groups: MarketGroup[] }) {
  const groups = inOrder(all);
  const desktop = useBreakpoint() === 'desktop';
  const [width, setWidth] = useState<number | null>(null);
  const [chosen, setChosen] = useState<PriceKind | null>(null);
  // Until it is measured, and in the server's HTML, the kind of screen decides.
  const wide = width === null ? desktop : width > ONE_CARD;
  const current = groups.find((group) => group.kind === chosen) ?? groups[0];
  const choice = !wide && groups.length > 1;
  const words = marketWords(groups);
  return (
    <Band tone="surface" label="Markets today">
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <SectionTitle action={<LinkButton href="/market-data" label="All market data" variant="secondary" compact />}>
          Markets today
        </SectionTitle>
        {words && <AppText style={styles.words}>{words}</AppText>}
        {choice && (
          <View role="group" aria-label="Choose a market" style={styles.choice}>
            {groups.map(({ kind }) => (
              <Part key={kind} label={PRICE_GROUPS[kind].title} chosen={kind === current.kind} onPress={() => setChosen(kind)} />
            ))}
          </View>
        )}
        <View style={[styles.cards, wide && styles.cardsWide]}>
          {/* The hidden ones stay in the page, so that search engines find all prices. */}
          {groups.map((group) => (
            <Card
              key={group.kind}
              group={group}
              headed={!choice}
              wide={wide}
              look={[wide && styles.cardWide, wide && groups.length === 1 && styles.cardAlone, choice && group !== current && styles.away]}
            />
          ))}
        </View>
      </View>
    </Band>
  );
}

function Part({ label, chosen, onPress }: { label: string; chosen: boolean; onPress: () => void }) {
  // aria-pressed is web only and missing from React Native's types.
  const toggle = { 'aria-pressed': chosen };
  return (
    <Pressable
      role="button"
      {...toggle}
      onPress={onPress}
      style={(state) => [styles.part, chosen ? styles.partOn : (state as { hovered?: boolean }).hovered && styles.partOver]}>
      <AppText variant="label" color={chosen ? Colors.onPrimary : Colors.primary} style={styles.center}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Card({ group, headed, wide, look }: { group: MarketGroup; headed: boolean; wide: boolean; look: object }) {
  const { kind, items } = group;
  const { title } = PRICE_GROUPS[kind];
  const banks = kind === 'currency' ? banksOf(group) : [];
  const [bank, setBank] = useState(0);
  const chosen = bank < banks.length ? bank : 0;
  const link = linkOf(group, banks[chosen]);
  return (
    <View role="region" aria-label={title} style={[styles.card, look]}>
      {headed && (
        <View style={styles.head}>
          <AppText variant="headline" level={3} color={Colors.onPrimary}>
            {title}
          </AppText>
        </View>
      )}
      {banks.length > 1 && <BankTabs names={banks.map(({ outlet }) => outlet.name)} chosen={chosen} onChoose={setBank} />}
      <View style={[styles.body, !wide && styles.bodySmall]}>
        {groupNote(group) ? (
          <AppText variant="small" style={styles.note}>
            {groupNote(group)}
          </AppText>
        ) : null}
        {banks.length > 0 ? (
          <BankPanes banks={banks} chosen={chosen} />
        ) : (
          <>
            <PriceTable kind={kind} label={title} items={items} />
            <AppText variant="small" style={styles.note}>
              {groupSource(items).text}
            </AppText>
          </>
        )}
        <HoverLink
          href={link.href}
          look={styles.link}
          render={(_, hovered) => (
            <AppText variant="label" color={Colors.link} style={[styles.big, hovered && styles.underlined]}>
              {link.label}
            </AppText>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { fontSize: 18, lineHeight: 27, maxWidth: 830, marginTop: 14, marginBottom: 20 },
  choice: { flexDirection: 'row', borderWidth: 1, borderColor: Colors.primary, borderRadius: Radius, marginBottom: 12, marginTop: Spacing.xs },
  part: { flexGrow: 1, flexBasis: 'auto', minHeight: Layout.touch, justifyContent: 'center', paddingHorizontal: 4, backgroundColor: Colors.background },
  partOn: { backgroundColor: Colors.primary },
  partOver: { backgroundColor: Colors.surface },
  center: { textAlign: 'center' },
  cards: { marginTop: Spacing.xs },
  cardsWide: { flexDirection: 'row', gap: Spacing.lg },
  card: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius },
  cardWide: { flex: 1, minWidth: 0 },
  cardAlone: { maxWidth: 620 },
  away: { display: 'none' },
  head: { backgroundColor: Colors.primary, borderTopWidth: 4, borderTopColor: Colors.accent, paddingVertical: 11, paddingHorizontal: 18 },
  body: { flexGrow: 1, paddingTop: 12, paddingHorizontal: 18, paddingBottom: 8 },
  bodySmall: { paddingHorizontal: 14 },
  note: { fontSize: 13, lineHeight: 18 },
  big: { fontSize: 15, lineHeight: 22 },
  link: { marginTop: 'auto', alignSelf: 'flex-start', minHeight: Layout.touch, justifyContent: 'center' },
  underlined: { textDecorationLine: 'underline', fontFamily: Fonts.semibold },
});
