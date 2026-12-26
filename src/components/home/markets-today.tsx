import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { MarketGroup, PriceKind } from '@/lib/types';

import { Change } from '../figures';
import { columnWidth, groupNote, groupSource, inOrder, itemNote, PRICE_GROUPS, priceTexts } from '../price-parts';
import { Band } from '../screen';
import { LinkButton } from '../ui/button';
import { HoverLink } from '../ui/hover-link';
import { SectionTitle } from '../ui/section-title';
import { AppText } from '../ui/text';
import { marketWords } from './market-words';

/** Below this width of the section there is room for one card only. */
const ONE_CARD = 860;

function linkOf(group: MarketGroup): { label: string; href: Href } {
  const { kind, total, items } = group;
  const place = (params: object): Href => ({ pathname: '/market-data', params: { prices: kind, ...params } });
  // Opens the first currency, because that is where the banks are.
  if (kind === 'currency') return { label: 'Compare banks', href: place({ price: items[0].id }) };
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
  const { title, item: itemTitle, columns } = PRICE_GROUPS[kind];
  const source = groupSource(items);
  const link = linkOf(group);
  const rows = items.map((item) => ({ item, texts: priceTexts(item, item.price), day: formatDate(item.price.asOf) }));
  const widths = [0, 1].map((n) => ({
    width: Math.max(columnWidth(rows.map(({ texts }) => texts[n]), n === 1 && kind !== 'currency' ? 22 : 0), 58),
  }));
  return (
    <View role="region" aria-label={title} style={[styles.card, look]}>
      {headed && (
        <View style={styles.head}>
          <AppText variant="headline" level={3} color={Colors.onPrimary}>
            {title}
          </AppText>
        </View>
      )}
      <View style={[styles.body, !wide && styles.bodySmall]}>
        {groupNote(group) ? (
          <AppText variant="small" style={styles.note}>
            {groupNote(group)}
          </AppText>
        ) : null}
        <View role="table" aria-label={title} style={styles.table}>
          <View role="row" style={[styles.row, styles.rowHead]}>
            <AppText role={'columnheader' as 'cell'} variant="small" style={[styles.name, styles.note]}>
              {itemTitle}
            </AppText>
            {columns.map((column, n) => (
              <AppText key={column} role={'columnheader' as 'cell'} variant="small" style={[styles.number, styles.note, widths[n]]}>
                {column}
              </AppText>
            ))}
          </View>
          {rows.map(({ item, texts, day }) => {
            // One day stands under the table. A price from another day says so itself.
            const note = [itemNote(item), day !== source.day && day].filter(Boolean).join(' · ');
            return (
              <View key={item.id} role="row" style={styles.row}>
                <View role="cell" style={styles.name}>
                  <AppText variant="label" style={styles.big}>
                    {item.name}
                  </AppText>
                  {note ? (
                    <AppText variant="small" style={styles.note}>
                      {note}
                    </AppText>
                  ) : null}
                </View>
                <AppText role="cell" variant="label" style={[styles.number, styles.big, widths[0]]}>
                  {texts[0]}
                </AppText>
                <View role="cell" style={[styles.second, widths[1]]}>
                  {kind !== 'currency' && item.price.changePercent !== null ? (
                    <Change percent={item.price.changePercent} />
                  ) : (
                    <AppText style={[styles.number, styles.big]}>{texts[1]}</AppText>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        <AppText variant="small" style={styles.note}>
          {source.text}
        </AppText>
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
  table: { marginTop: 6, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: Colors.border },
  rowHead: { borderBottomColor: Colors.inputBorder },
  name: { flex: 1, minWidth: 0 },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  second: { alignItems: 'flex-end' },
  big: { fontSize: 15, lineHeight: 22 },
  link: { marginTop: 'auto', alignSelf: 'flex-start', minHeight: Layout.touch, justifyContent: 'center' },
  underlined: { textDecorationLine: 'underline', fontFamily: Fonts.semibold },
});
