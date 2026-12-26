import { formatChange, formatDate, formatNumber } from '@/hooks/format';
import type { MarketGroup, Price, PricedItem, PriceKind } from '@/lib/types';

export const PRICE_KINDS = ['currency', 'commodity', 'share'] as const satisfies readonly PriceKind[];

export const PRICE_GROUPS: Record<PriceKind, { title: string; item: string; columns: readonly [string, string] }> = {
  currency: { title: 'Currencies', item: 'Currency', columns: ['Buying', 'Selling'] },
  commodity: { title: 'Commodities', item: 'Commodity', columns: ['Price', 'Change'] },
  share: { title: 'Shares', item: 'Company', columns: ['Price', 'Change'] },
};

/** Known groups with something in them, always in the same order. */
export const inOrder = (groups: readonly MarketGroup[]) =>
  PRICE_KINDS.flatMap((kind) => groups.filter((group) => group.kind === kind && group.items.length > 0));

const isBirr = (unit: string) => /^(etb|birr)?$/i.test(unit.trim());

/** What the numbers of a group mean. Commodities have their units in the rows. */
export function groupNote({ kind, items }: MarketGroup): string {
  if (kind === 'currency') return 'Birr for one unit';
  if (kind === 'commodity') return '';
  return items.every((item) => isBirr(item.unit)) ? 'Ethiopian companies, birr for one share' : 'Ethiopian companies, price of one share';
}

/** The small line under a name. */
export function itemNote({ kind, code, unit }: Pick<PricedItem, 'kind' | 'code' | 'unit'>): string {
  if (kind === 'commodity') return unit || code;
  return [code, kind === 'share' && !isBirr(unit) ? unit : ''].filter(Boolean).join(' · ');
}

export const chartUnit = ({ kind, unit }: Pick<PricedItem, 'kind' | 'unit'>) => (kind !== 'commodity' && isBirr(unit) ? 'ETB' : unit);

/** The two numbers of a row as text. */
export const priceTexts = ({ kind, decimals }: Pick<PricedItem, 'kind' | 'decimals'>, price: Price): [string, string] => [
  formatNumber(price.value, decimals),
  kind === 'currency'
    ? price.selling === null ? '–' : formatNumber(price.selling, decimals)
    : price.changePercent === null ? '–' : formatChange(price.changePercent),
];

/** Room for the longest of these numbers, so that they stand under each other in every row. */
export const columnWidth = (texts: string[], extra = 0) => Math.ceil(Math.max(...texts.map((text) => text.length)) * 8.4) + 6 + extra;

/** The newest day among the prices and everybody who gave them. */
export function groupSource(items: readonly PricedItem[]): { day: string; text: string } {
  const newest = items.reduce((last, { price }) => (Date.parse(price.asOf) > Date.parse(last) ? price.asOf : last), items[0].price.asOf);
  const names = [...new Set(items.map(({ price }) => price.sourceName).filter(Boolean))];
  const day = formatDate(newest);
  return { day, text: [day, names.length && `${names.length === 1 ? 'Source' : 'Sources'}: ${names.join(', ')}`].filter(Boolean).join(' · ') };
}
