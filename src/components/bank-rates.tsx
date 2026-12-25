import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { formatDate, formatNumber } from '@/hooks/format';
import type { BankRate, BankRates as Rates } from '@/lib/types';

import { Difference } from './figures';
import { Button } from './ui/button';
import { Field } from './ui/field';
import { Notice } from './ui/notice';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';

type Column = 'bank' | 'buying' | 'selling';
const FIRST_ROWS = 10;
/** Fewer banks than this are found quicker by looking. */
const SEARCH_FROM = 8;

/**
 * The source lists the central bank between the others, with one price for buying and selling. Nobody can buy dollars
 * there, so it must not come out as the best. Its rate is the official one above the table.
 */
const CENTRAL_BANK = /^national bank\b/i;

/** What is best for the reader comes first. */
const COLUMNS: Record<Column, { title: string; first: 'ascending' | 'descending' }> = {
  bank: { title: 'Bank', first: 'ascending' },
  buying: { title: 'Buying', first: 'descending' },
  selling: { title: 'Selling', first: 'ascending' },
};

/** The best rate and who has it, or null when there is nothing to choose between. */
function bestOf(rates: BankRate[], column: 'buying' | 'selling') {
  const values = rates.map((rate) => rate[column]);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  if (low === high) return null;
  const value = column === 'buying' ? high : low;
  return { value, banks: rates.filter((rate) => rate[column] === value).map((rate) => rate.bank).sort() };
}

/** What each bank pays and asks for US dollars, to compare. */
export function BankRates({ data, scrollHere }: { data: Rates; scrollHere: boolean }) {
  const { source, effectiveAt, outdated } = data;
  const rates = data.rates.filter((rate) => !CENTRAL_BANK.test(rate.bank));
  const [sort, setSort] = useState<{ column: Column; direction: 'ascending' | 'descending' }>({
    column: 'buying',
    direction: 'descending',
  });
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const top = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    // Exists on web only. Elsewhere the reader scrolls.
    if (scrollHere) (top.current as unknown as Partial<HTMLElement> | null)?.scrollIntoView?.();
  }, [scrollHere]);

  if (!rates.length) return null;

  const day = formatDate(effectiveAt);
  // Two decimals, unless the banks' rates differ further down.
  const decimals = rates.some((rate) => [rate.buying, rate.selling].some((n) => Math.abs(n * 100 - Math.round(n * 100)) > 1e-6)) ? 4 : 2;
  const best = { buying: bestOf(rates, 'buying'), selling: bestOf(rates, 'selling') };
  const compared = rates.some((rate) => rate.buyingChange !== null || rate.sellingChange !== null);

  const wanted = search.trim().toLowerCase();
  const found = rates
    .filter((rate) => rate.bank.toLowerCase().includes(wanted))
    .sort((a, b) => {
      const order = sort.column === 'bank' ? a.bank.localeCompare(b.bank) : a[sort.column] - b[sort.column];
      return (sort.direction === 'ascending' ? order : -order) || a.bank.localeCompare(b.bank);
    });
  const shown = open || wanted ? found : found.slice(0, FIRST_ROWS);

  const bestLine = (column: 'buying' | 'selling') => {
    const it = best[column];
    if (!it) return null;
    const others = it.banks.length - 1;
    return (
      <AppText variant="label">
        {column === 'buying' ? 'Highest' : 'Lowest'}: {formatNumber(it.value, decimals)} ETB, {it.banks[0]}
        {others > 0 ? ` and ${others} more` : ''}
      </AppText>
    );
  };

  return (
    <View ref={top} role="region" aria-label="What banks pay for dollars" style={styles.box}>
      <View style={styles.head}>
        <SectionTitle>What banks pay for dollars</SectionTitle>
        <AppText variant="small">
          Birr for one US dollar on {day} · Source: {source}
        </AppText>
      </View>
      {outdated && (
        <Notice announce={false}>These bank rates are from {day}. Ask your bank for today’s rate.</Notice>
      )}
      <View style={styles.meanings}>
        <View style={styles.meaning}>
          <AppText variant="small">
            <AppText variant="label">Buying</AppText> is what the bank pays you for a dollar.
          </AppText>
          {bestLine('buying')}
        </View>
        <View style={styles.meaning}>
          <AppText variant="small">
            <AppText variant="label">Selling</AppText> is what you pay the bank for a dollar.
          </AppText>
          {bestLine('selling')}
        </View>
      </View>
      {rates.length >= SEARCH_FROM && (
        <View style={styles.search}>
          <Field label="Find a bank" value={search} onChangeText={setSearch} autoCorrect={false} />
        </View>
      )}
      <View>
        <View role="table" aria-label={`What banks pay for dollars, ${day}`}>
          <View role="row" style={styles.tableHead}>
            {(Object.keys(COLUMNS) as Column[]).map((column) => (
              <Heading
                key={column}
                column={column}
                direction={sort.column === column ? sort.direction : null}
                onPress={() =>
                  setSort({
                    column,
                    direction:
                      sort.column !== column
                        ? COLUMNS[column].first
                        : sort.direction === 'ascending'
                          ? 'descending'
                          : 'ascending',
                  })
                }
              />
            ))}
          </View>
          {shown.map((rate) => (
            <View key={rate.bank} role="row" style={styles.row}>
              <AppText role="cell" variant="label" style={styles.bank}>
                {rate.bank}
              </AppText>
              {(['buying', 'selling'] as const).map((column) => (
                <View key={column} role="cell" style={styles.rate}>
                  {rate[column] === best[column]?.value && (
                    <AppText variant="meta" color={Colors.onPrimary} style={styles.best}>
                      Best {column}
                    </AppText>
                  )}
                  <AppText variant="headlineSmall" style={styles.number}>
                    {formatNumber(rate[column], decimals)}
                  </AppText>
                  {compared && <Difference amount={rate[`${column}Change`]} decimals={decimals} />}
                </View>
              ))}
            </View>
          ))}
        </View>
        {/* Always there, so that screen readers hear a search without results. */}
        <View aria-live="polite">
          {found.length === 0 && (
            <AppText variant="small" style={styles.none}>
              No bank with that name.
            </AppText>
          )}
        </View>
      </View>
      {compared && (
        <AppText variant="meta">The small line under a rate is its change in birr since the bank’s rates before.</AppText>
      )}
      {!wanted && rates.length > FIRST_ROWS && (
        <View style={styles.more}>
          <Button
            label={open ? 'Show fewer banks' : `Show all ${rates.length} banks`}
            variant="secondary"
            aria-expanded={open}
            onPress={() => setOpen(!open)}
          />
        </View>
      )}
    </View>
  );
}

/** A column heading that sorts. */
function Heading({
  column,
  direction,
  onPress,
}: {
  column: Column;
  direction: 'ascending' | 'descending' | null;
  onPress: () => void;
}) {
  // aria-sort is web only and missing from React Native's types.
  const sorted = { 'aria-sort': direction ?? 'none' };
  return (
    <View role={'columnheader' as 'cell'} {...sorted} style={column === 'bank' ? styles.bank : styles.rate}>
      <Pressable
        role="button"
        aria-label={`Sort by ${COLUMNS[column].title.toLowerCase()}`}
        onPress={onPress}
        style={(state) => [
          styles.sort,
          column !== 'bank' && styles.sortRight,
          (state.pressed || (state as { hovered?: boolean }).hovered) && styles.sortOver,
        ]}>
        <AppText variant="label" color={Colors.primary}>
          {COLUMNS[column].title}
          <AppText variant="label" aria-hidden color={direction ? Colors.primary : Colors.muted}>
            {direction === 'ascending' ? ' ↑' : direction === 'descending' ? ' ↓' : ' ↕'}
          </AppText>
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  head: { gap: Spacing.xs },
  meanings: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.lg, rowGap: 12 },
  meaning: { flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 2 },
  search: { maxWidth: 320 },
  tableHead: { flexDirection: 'row', gap: Spacing.sm, borderBottomWidth: 2, borderBottomColor: Colors.primary },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  bank: { flex: 1.3, minWidth: 0, alignSelf: 'center' },
  rate: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
  best: { fontFamily: Fonts.semibold, backgroundColor: Colors.primary, paddingHorizontal: 6, paddingVertical: 1, marginBottom: 2 },
  sort: { minHeight: Layout.touch, justifyContent: 'center', alignSelf: 'stretch' },
  sortRight: { alignItems: 'flex-end' },
  sortOver: { backgroundColor: Colors.surface },
  none: { paddingVertical: Spacing.md },
  more: { alignItems: 'flex-start' },
});
