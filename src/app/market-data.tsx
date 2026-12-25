import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LoaderFunction, Metadata } from 'expo-router/server';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BankRates } from '@/components/bank-rates';
import { Change, FigureTag, sourceLine } from '@/components/figures';
import { FirstData } from '@/components/first-data';
import { LineChart } from '@/components/line-chart';
import { Prices } from '@/components/prices';
import { Screen } from '@/components/screen';
import { pageMeta } from '@/components/seo/meta';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Notice, StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { Colors, Layout, Spacing } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { formatAsOf, formatNumber, formatValue } from '@/hooks/format';
import { firstData } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { Figure, FigureGroup, FigureValue, MarketGroup } from '@/lib/types';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Market data',
    description: 'Today’s exchange rates of the birr, commodity prices and Ethiopian shares, and how they moved, each with its source and date.',
    path: '/market-data',
  });
}

const GROUPS = [
  { value: 'currency', label: 'Currencies' },
  { value: 'shares', label: 'Shares' },
  { value: 'commodities', label: 'Commodities' },
  { value: 'bonds', label: 'Bonds' },
] as const satisfies { value: FigureGroup; label: string }[];

/** Null for a part that could not be loaded. */
interface Data {
  figures: Figure[] | null;
  prices: MarketGroup[] | null;
}

async function load(): Promise<Data> {
  const [figures, prices] = await Promise.allSettled([api.listFigures(), api.listPrices()]);
  // One part is better than none.
  if (figures.status === 'rejected' && prices.status === 'rejected') throw figures.reason;
  return { figures: figures.status === 'fulfilled' ? figures.value : null, prices: prices.status === 'fulfilled' ? prices.value : null };
}

export const loader: LoaderFunction<First<Data>> = (request) => firstData(request, null, load);

export default function MarketDataScreen() {
  return <FirstData<Data>>{(first) => <MarketData first={first} />}</FirstData>;
}

function MarketData({ first }: { first: Answer<Data> | null }) {
  const { status, data, error, retry } = useLoad(load, first);
  const params = useLocalSearchParams<{ figure?: string; prices?: string; price?: string }>();
  const groups = data?.prices?.filter((group) => group.items.length > 0) ?? [];
  const figures = data?.figures ?? [];
  return (
    <Screen
      title="Market data"
      top={<PageIntro title="Market data" text="Prices and rates today, and how they have moved. Each one shows its source and date." />}>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock title="Market data could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && (
        <>
          {!data.prices && <StateBlock title="Today’s prices could not be loaded" onRetry={retry} />}
          {groups.length > 0 && <Prices groups={groups} startAt={params.prices} startOpen={params.price} />}
          {!data.figures && <StateBlock title="The figures over time could not be loaded" onRetry={retry} />}
          {figures.length > 0 && (
            <FiguresPart titled={groups.length > 0} scrollHere={groups.length > 0 && Boolean(params.figure)}>
              <Figures figures={figures} />
            </FiguresPart>
          )}
          {data.prices && data.figures && !groups.length && !figures.length && (
            <StateBlock title="No figures yet" message="Market figures will appear here." />
          )}
        </>
      )}
    </Screen>
  );
}

/** The figures under the prices. */
function FiguresPart({ titled, scrollHere, children }: { titled: boolean; scrollHere: boolean; children: ReactNode }) {
  const top = useRef<ComponentRef<typeof View>>(null);
  const [came] = useState(scrollHere);
  useEffect(() => {
    // A link to one figure starts there. Choosing another one later does not move the page. Exists on web only.
    if (came) (top.current as unknown as Partial<HTMLElement> | null)?.scrollIntoView?.();
  }, [came]);
  return (
    <View ref={top} style={styles.figures}>
      {titled && <SectionTitle>More figures</SectionTitle>}
      {children}
    </View>
  );
}

function Figures({ figures }: { figures: Figure[] }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ figure?: string; banks?: string }>();
  const desktop = useBreakpoint() === 'desktop';
  const groups = GROUPS.filter(({ value }) => figures.some((figure) => figure.group === value));
  const current = figures.find((figure) => figure.id === params.figure) ?? figures.find((f) => f.group === groups[0].value)!;
  // Bank rates are for US dollars. They stay in reach when an admin has hidden the official rate.
  const withBanks = current.group === 'currency' && (current.automatic || !figures.some((figure) => figure.automatic));
  const inGroup = figures.filter((figure) => figure.group === current.group);
  const choose = (figure: Figure) => router.setParams({ figure: figure.id, banks: undefined });

  return (
    <>
      <Choice
        label="Kind of figure"
        options={groups}
        value={current.group}
        onChange={(group) => choose(figures.find((figure) => figure.group === group)!)}
      />
      {current.isSample && <Notice announce={false}>Sample data. Not real prices.</Notice>}
      <View style={[styles.page, desktop && styles.pageDesktop]}>
        <View role="group" aria-label="Choose a figure" style={desktop && styles.list}>
          {inGroup.map((figure) => (
            <Option key={figure.id} figure={figure} chosen={figure === current} onPress={() => choose(figure)} />
          ))}
        </View>
        <View style={desktop && styles.fill}>
          <Detail key={current.id} figure={current} withBanks={withBanks} showBanks={params.banks === '1'} />
        </View>
      </View>
    </>
  );
}

function Option({ figure, chosen, onPress }: { figure: Figure; chosen: boolean; onPress: () => void }) {
  // aria-pressed is web only and missing from React Native's types.
  const toggle = { 'aria-pressed': chosen };
  return (
    <Pressable
      role="button"
      {...toggle}
      onPress={onPress}
      style={(state) => [
        styles.option,
        ((state as { hovered?: boolean }).hovered || chosen) && styles.optionChosen,
        chosen && styles.optionMarked,
      ]}>
      <View style={styles.optionName}>
        <AppText variant="label" style={styles.shrink}>
          {figure.name}
        </AppText>
        <FigureTag figure={figure} />
      </View>
      <View style={styles.optionValue}>
        <AppText variant="headlineSmall">
          {figure.value === null ? '–' : `${formatNumber(figure.value, figure.decimals)}${figure.unit === '%' ? '%' : ''}`}
        </AppText>
        <Change percent={figure.changePercent} />
      </View>
    </Pressable>
  );
}

const DAY = 86_400_000;
const RANGES = [
  { value: 'month', label: '1 month', days: 31 },
  { value: 'quarter', label: '3 months', days: 92 },
  { value: 'all', label: 'All', days: Infinity },
] as const;
type Range = (typeof RANGES)[number]['value'];

function Detail({
  figure,
  withBanks,
  showBanks,
}: {
  figure: Figure;
  withBanks: boolean;
  /** Came for the banks: start there. */
  showBanks: boolean;
}) {
  const breakpoint = useBreakpoint();
  const history = useLoad(useCallback(() => api.getFigureHistory(figure.id), [figure.id]));
  // Extra to the figure: when it fails or is empty, the page simply goes without.
  const banks = useLoad(useCallback(async () => (withBanks ? api.getBankRates() : null), [withBanks]));
  const [range, setRange] = useState<Range>('all');
  const all = history.data ?? [];
  const newest = all.length ? new Date(all[all.length - 1].asOf).getTime() : 0;
  const within = (days: number) => all.filter((v) => newest - new Date(v.asOf).getTime() <= days * DAY);
  // Only periods that show something else than the whole.
  const ranges = RANGES.filter(({ days }) => days === Infinity || (within(days).length >= 2 && within(days).length < all.length));
  const values = within(RANGES.find(({ value }) => value === range)!.days);

  return (
    <View style={styles.detail}>
      <View style={styles.headline}>
        <SectionTitle action={<FigureTag figure={figure} />}>{figure.name}</SectionTitle>
        <View style={styles.now}>
          <AppText variant={breakpoint === 'phone' ? 'titleSmall' : 'numberLarge'}>
            {figure.value === null ? 'No value yet' : formatNumber(figure.value, figure.decimals)}
            {figure.value !== null && figure.unit === '%' ? '%' : ''}
          </AppText>
          {figure.value !== null && figure.unit !== '%' && <AppText color={Colors.muted}>{figure.unit}</AppText>}
          <Change percent={figure.changePercent} large />
        </View>
        <AppText variant="small">
          {sourceLine(figure)}
          {figure.changePercent === null ? '' : ' · Change since the value before'}
        </AppText>
      </View>
      {history.status === 'loading' && (
        <View style={styles.wait}>
          <StateBlock loading />
        </View>
      )}
      {history.status === 'error' && (
        <StateBlock title="The history could not be loaded" message={history.error} onRetry={history.retry} />
      )}
      {history.status === 'ready' && all.length < 2 && (
        <AppText variant="small">
          {all.length ? 'There is only one value so far. ' : ''}The chart starts here when there are more days.
        </AppText>
      )}
      {all.length >= 2 && (
        <>
          {ranges.length > 1 && <Choice label="Period" options={ranges} value={range} onChange={setRange} />}
          <LineChart
            name={figure.name}
            values={values}
            decimals={figure.decimals}
            unit={figure.unit}
            daily={figure.automatic}
            height={breakpoint === 'phone' ? 240 : 340}
          />
          <AppText variant="meta">
            {figure.name}
            {figure.unit ? `, ${figure.unit}` : ''}. {figure.source ? `Source: ${figure.source}. ` : ''}
            {figure.isSample && !/sample/i.test(figure.source) ? 'Sample data. ' : ''}The scale does not start at zero.
          </AppText>
        </>
      )}
      {banks.data && banks.data.rates.length > 0 && (
        <BankRates data={banks.data} scrollHere={showBanks && history.status !== 'loading'} />
      )}
      {values.length > 1 && <ValueTable key={range} figure={figure} values={values} />}
    </View>
  );
}

const FIRST_ROWS = 10;

function ValueTable({ figure, values }: { figure: Figure; values: FigureValue[] }) {
  const [open, setOpen] = useState(false);
  const rows = values
    .map((value, index) => {
      const before = values[index - 1]?.value;
      return { ...value, change: before ? ((value.value - before) / Math.abs(before)) * 100 : null };
    })
    .reverse();
  const shown = open ? rows : rows.slice(0, FIRST_ROWS);
  return (
    <View style={styles.values}>
      <AppText variant="heading" level={2}>
        {figure.name}, past values
      </AppText>
      <View role="table" aria-label={`${figure.name}, values`}>
        <View role="row" style={[styles.tableRow, styles.tableHead]}>
          {['Time', 'Value', 'Change'].map((title, index) => (
            <AppText
              key={title}
              role={'columnheader' as 'cell'}
              variant="label"
              style={index === 0 ? styles.time : styles.numberCell}>
              {title}
            </AppText>
          ))}
        </View>
        {shown.map((row) => (
          <View key={row.id} role="row" style={styles.tableRow}>
            <AppText role="cell" variant="small" style={styles.time}>
              {formatAsOf(row.asOf, figure.automatic)}
            </AppText>
            <AppText role="cell" variant="small" color={Colors.text} style={styles.numberCell}>
              {formatValue(row.value, figure.decimals, figure.unit === '%' ? '%' : '')}
            </AppText>
            <View role="cell" style={styles.changeCell}>
              {row.change === null ? <AppText variant="small">–</AppText> : <Change percent={row.change} />}
            </View>
          </View>
        ))}
      </View>
      {rows.length > FIRST_ROWS && (
        <View style={styles.more}>
          <Button
            label={open ? 'Show fewer values' : `Show all ${rows.length} values`}
            variant="secondary"
            aria-expanded={open}
            onPress={() => setOpen(!open)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  figures: { gap: Spacing.lg },
  shrink: { flexShrink: 1 },
  page: { gap: Spacing.xl },
  pageDesktop: { flexDirection: 'row', gap: 40 },
  list: { width: Layout.rail },
  option: {
    minHeight: 64,
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
  },
  optionChosen: { backgroundColor: Colors.surface },
  optionMarked: { borderLeftColor: Colors.accent },
  optionName: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  optionValue: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm },
  detail: { gap: Spacing.lg },
  headline: { gap: Spacing.xs },
  now: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 },
  wait: { minHeight: 340, justifyContent: 'center' },
  values: { gap: Spacing.md },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  tableHead: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
  time: { flex: 1.4 },
  numberCell: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  changeCell: { flex: 1, alignItems: 'flex-end' },
  more: { alignItems: 'flex-start' },
});
