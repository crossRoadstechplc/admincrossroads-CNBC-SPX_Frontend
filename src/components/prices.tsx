import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Layout, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { MarketGroup, Price, PricedItem } from '@/lib/types';

import { bankKey, banksOf, BankTabs, paneProps, type Banks } from './bank-tabs';
import { Change } from './figures';
import { PriceTable } from './home/price-table';
import { TextLink } from './legal';
import { LineChart } from './line-chart';
import { chartUnit, columnWidth, groupNote, groupSource, inOrder, itemNote, PRICE_GROUPS, priceTexts } from './price-parts';
import { Icon } from './ui/icon';
import { StateBlock } from './ui/notice';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';

/** Every price in its group. Each opens to the other outlets and its history. */
export function Prices({
  groups,
  startAt,
  startOpen,
  startBank,
  onBank,
}: {
  groups: MarketGroup[];
  /** The group a link asked for, which is scrolled to. */
  startAt?: string;
  /** The item a link asked for, which is open from the start. */
  startOpen?: string;
  /** The bank a link asked for. */
  startBank?: string;
  /** Told when somebody chooses a bank. */
  onBank: (bank: string) => void;
}) {
  return (
    <View style={styles.all}>
      <SectionTitle>Prices today</SectionTitle>
      {inOrder(groups).map((group) => (
        <Group
          key={group.kind}
          group={group}
          scrollHere={group.kind === startAt}
          startOpen={startOpen}
          startBank={startBank}
          onBank={onBank}
        />
      ))}
    </View>
  );
}

/** The bank to start with. One that has the currency a link asked for comes before one that does not. */
function firstBank(banks: Banks, group: MarketGroup, startBank?: string, startOpen?: string): number {
  const wanted = banks.findIndex((bank) => bankKey(bank) === startBank);
  const item = group.items.find(({ id }) => id === startOpen);
  const has = (bank?: Banks[number]) => Boolean(bank?.items.some(({ id }) => id === startOpen));
  if (!item || !banks.some(has)) return Math.max(wanted, 0);
  if (has(banks[wanted])) return wanted;
  const shown = banks.findIndex((bank) => has(bank) && bankKey(bank) === item.price.sourceId);
  return shown >= 0 ? shown : banks.findIndex(has);
}

const isSame = (a: Price, b: Price) => a.sourceId === b.sourceId && (a.sourceId !== null || a.sourceName === b.sourceName);

function Group({
  group,
  scrollHere,
  startOpen,
  startBank,
  onBank,
}: {
  group: MarketGroup;
  scrollHere: boolean;
  startOpen?: string;
  startBank?: string;
  onBank: (bank: string) => void;
}) {
  const { kind, items } = group;
  const { title } = PRICE_GROUPS[kind];
  const banks = kind === 'currency' ? banksOf(group) : [];
  const [chosen, setChosen] = useState(() => firstBank(banks, group, startBank, startOpen));
  const bank = banks[chosen] ?? banks[0];
  const top = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    // Exists on web only. Elsewhere the reader scrolls.
    if (scrollHere) (top.current as unknown as Partial<HTMLElement> | null)?.scrollIntoView?.();
  }, [scrollHere]);

  /** The same items with the prices of the chosen bank, and all others to compare with. */
  const atBank = bank?.items.map((item) => {
    const shown = items.find(({ id }) => id === item.id)!;
    return { ...item, others: [shown.price, ...shown.others].filter((price) => !isSame(price, item.price)) };
  });
  // In no bank's tab, because every price is older.
  const older = bank ? items.filter(({ id }) => !banks.some((one) => one.items.some((item) => item.id === id))) : [];
  return (
    <View ref={top} role="region" aria-label={title} style={styles.group}>
      <View style={styles.head}>
        <AppText variant="headline" level={3} color={Colors.onPrimary}>
          {title}
        </AppText>
      </View>
      {banks.length > 1 && (
        <BankTabs
          names={banks.map(({ outlet }) => outlet.name)}
          chosen={chosen}
          onChoose={(index) => {
            setChosen(index);
            onBank(bankKey(banks[index]));
          }}
        />
      )}
      {groupNote(group) ? (
        <AppText variant="small" style={styles.note}>
          {groupNote(group)}
        </AppText>
      ) : null}
      {bank && atBank ? (
        <>
          {/* One list for all banks, so that an opened currency stays open when another bank is chosen. */}
          <View {...(banks.length > 1 && paneProps(chosen))}>
            <Items items={atBank} all={items} startOpen={startOpen} />
            <AppText variant="small" style={styles.source}>
              {groupSource(atBank).day} · Source: <SourceLink price={bank.outlet} />
            </AppText>
          </View>
          {older.length > 0 && (
            <>
              <AppText variant="headlineSmall" level={4 as 3} style={styles.older}>
                Older prices
              </AppText>
              <Items items={older} startOpen={startOpen} />
            </>
          )}
          {/* The other banks stay in the page, so that search engines find all rates. */}
          {banks.map(
            (one, index) =>
              one !== bank && (
                <View key={bankKey(one)} {...paneProps(index)} style={styles.away}>
                  <PriceTable kind={kind} label={`${title}, ${one.outlet.name}`} items={one.items} />
                </View>
              ),
          )}
        </>
      ) : (
        <Items items={items} startOpen={startOpen} />
      )}
    </View>
  );
}

/** Rows that open. `all` has the same items as the server shows them, when these are the prices of one bank. */
function Items({ items, all, startOpen }: { items: PricedItem[]; all?: PricedItem[]; startOpen?: string }) {
  const { kind } = items[0];
  const { item: itemTitle, columns } = PRICE_GROUPS[kind];
  const phone = useBreakpoint() === 'phone';
  const texts = items.map((item) => priceTexts(item, item.price));
  const widths = [0, 1].map((n) => ({
    width: Math.max(columnWidth(texts.map((pair) => pair[n]), n === 1 && kind !== 'currency' ? 22 : 0), phone ? 58 : 110),
  }));
  return (
    <>
      {/* Each row below says these words itself to screen readers. */}
      <View aria-hidden style={[styles.row, phone && styles.tight, styles.rowHead]}>
        <AppText variant="small" style={styles.name}>
          {itemTitle}
        </AppText>
        {columns.map((column, n) => (
          <AppText key={column} variant="small" style={[styles.number, widths[n]]}>
            {column}
          </AppText>
        ))}
        <View style={styles.mark} />
      </View>
      <View role="list">
        {items.map((item, index) => (
          <Item
            key={item.id}
            item={item}
            shown={all?.find(({ id }) => id === item.id)?.price}
            texts={texts[index]}
            widths={widths}
            startOpen={item.id === startOpen}
          />
        ))}
      </View>
    </>
  );
}

function Item({
  item,
  shown,
  texts,
  widths,
  startOpen,
}: {
  item: PricedItem;
  /** The price outside the tabs, whose outlet the history comes from. Only for a row of one bank. */
  shown?: Price;
  texts: [string, string];
  widths: { width: number }[];
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const phone = useBreakpoint() === 'phone';
  const { kind, price } = item;
  const { columns } = PRICE_GROUPS[kind];
  const note = itemNote(item);
  // The bank stands in the tab and under the list.
  const from = [formatDate(price.asOf), !shown && price.sourceName].filter(Boolean).join(' · ');
  const id = `price-${item.id}`;
  const second = texts[1] === '-' ? 'not known' : texts[1];
  const about = `${item.name}${note ? `, ${note}` : ''}. ${columns[0]} ${texts[0]}. ${columns[1]} ${second}. ${from}`;
  return (
    <View role="listitem" style={styles.item}>
      <Pressable
        role="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={about}
        onPress={() => setOpen(!open)}
        style={(state) => [styles.row, phone && [styles.rowPhone, styles.tight], styles.press, (state.pressed || (state as { hovered?: boolean }).hovered || open) && styles.over]}>
        <View style={styles.name}>
          <AppText variant="headlineSmall">{item.name}</AppText>
          {!phone && <AppText variant="meta">{[note, from].filter(Boolean).join(' · ')}</AppText>}
        </View>
        <AppText variant="headlineSmall" style={[styles.number, widths[0]]}>
          {texts[0]}
        </AppText>
        <View style={[styles.second, widths[1]]}>
          {kind !== 'currency' && price.changePercent !== null ? (
            <Change percent={price.changePercent} />
          ) : (
            <AppText variant="headlineSmall" style={styles.number}>
              {texts[1]}
            </AppText>
          )}
        </View>
        <View style={styles.mark}>
          <Icon name="chevron" color={Colors.primary} flipped={open} />
        </View>
        {phone && (
          <AppText variant="meta" style={styles.full}>
            {[note, from].filter(Boolean).join(' · ')}
          </AppText>
        )}
      </Pressable>
      {open && (
        <View nativeID={id} style={styles.detail}>
          <Outlets item={item} />
          <History item={item} source={shown ?? price} />
        </View>
      )}
    </View>
  );
}

/** The outlet that is shown and the others under it. */
function Outlets({ item }: { item: PricedItem }) {
  const phone = useBreakpoint() === 'phone';
  const { kind, price, others } = item;
  const { columns } = PRICE_GROUPS[kind];
  const rows = [price, ...others];
  const texts = rows.map((one) => priceTexts(item, one));
  const widths = [0, 1].map((n) => ({ width: Math.max(columnWidth(texts.map((pair) => pair[n]), 22), 58) }));
  return (
    <View style={styles.part}>
      <AppText variant="headlineSmall" level={3}>
        {others.length ? (kind === 'currency' ? 'Compare banks' : 'Compare outlets') : 'Where it comes from'}
      </AppText>
      <View role="table" aria-label={`${item.name} by outlet`}>
        <View role="row" style={[styles.row, styles.inner, styles.rowHead]}>
          <AppText role={'columnheader' as 'cell'} variant="small" style={styles.name}>
            {kind === 'currency' ? 'Bank or outlet' : 'Outlet'}
          </AppText>
          {columns.map((column, n) => (
            <AppText key={column} role={'columnheader' as 'cell'} variant="small" style={[styles.number, widths[n]]}>
              {column}
            </AppText>
          ))}
        </View>
        {rows.map((one, index) => (
          <View key={`${one.sourceId}-${index}`} role="row" style={[styles.row, styles.inner, styles.line, phone && styles.rowPhone, phone && styles.end]}>
            <View role="cell" style={phone ? styles.full : styles.name}>
              <AppText variant="label">
                <SourceLink price={one} />
              </AppText>
              <AppText variant="meta">
                {formatDate(one.asOf)}
                {index === 0 && others.length > 0 ? ' · Shown above' : ''}
              </AppText>
            </View>
            <AppText role="cell" variant="label" style={[styles.number, widths[0]]}>
              {texts[index][0]}
            </AppText>
            <View role="cell" style={[styles.second, widths[1]]}>
              {kind !== 'currency' && one.changePercent !== null ? (
                <Change percent={one.changePercent} />
              ) : (
                <AppText variant="label" style={styles.number}>
                  {texts[index][1]}
                </AppText>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function SourceLink({ price: { sourceName, sourceUrl } }: { price: Pick<Price, 'sourceName' | 'sourceUrl'> }) {
  return sourceUrl?.startsWith('https://') ? <TextLink href={sourceUrl as Href}>{sourceName}</TextLink> : sourceName;
}

function History({ item, source }: { item: PricedItem; source: Price }) {
  const phone = useBreakpoint() === 'phone';
  const { status, data, error, retry } = useLoad(
    useCallback(async () => (await api.getPriceHistory(item.id)).map((value) => ({ ...value, id: value.asOf })), [item.id]),
  );
  return (
    <View style={styles.part}>
      <AppText variant="headlineSmall" level={3}>
        {item.kind === 'currency' ? 'Buying price over time' : 'Price over time'}
        {isSame(source, item.price) ? '' : `: ${source.sourceName}`}
      </AppText>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock title="The history could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && data.length < 2 && <AppText variant="small">No history yet.</AppText>}
      {status === 'ready' && data.length >= 2 && (
        <>
          <LineChart name={item.name} values={data} decimals={item.decimals} unit={chartUnit(item)} daily height={phone ? 220 : 280} />
          <AppText variant="meta">
            {[item.name, chartUnit(item)].filter(Boolean).join(', ')}. Source: {source.sourceName}. The scale does not start at zero.
          </AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: Spacing.lg },
  group: { borderWidth: 1, borderColor: Colors.border },
  head: { backgroundColor: Colors.primary, borderTopWidth: 4, borderTopColor: Colors.accent, paddingVertical: 11, paddingHorizontal: Spacing.md },
  note: { paddingHorizontal: Spacing.md, paddingTop: 12 },
  source: { padding: Spacing.md, fontSize: 13, lineHeight: 18 },
  older: { paddingHorizontal: Spacing.md, paddingTop: Spacing.sm },
  away: { display: 'none' },
  item: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 9, paddingHorizontal: Spacing.md },
  rowHead: { borderBottomWidth: 1, borderBottomColor: Colors.inputBorder },
  // Phones: the source gets a line of its own.
  rowPhone: { flexWrap: 'wrap', rowGap: 2 },
  tight: { paddingHorizontal: 12, columnGap: 4 },
  end: { justifyContent: 'flex-end' },
  full: { flexBasis: '100%', gap: 2 },
  inner: { paddingHorizontal: 0 },
  line: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  press: { minHeight: Layout.touch },
  over: { backgroundColor: Colors.surface },
  name: { flex: 1, minWidth: 0, gap: 2 },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  second: { alignItems: 'flex-end' },
  mark: { width: 18 },
  detail: { gap: Spacing.lg, paddingVertical: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  part: { gap: Spacing.sm, paddingHorizontal: Spacing.md },
});
