import type { PriceItem, PriceItemInput, PriceKind, PricesAdmin, PriceSource, PriceSourceInput } from '@/lib/types';

import { changePercent } from './daily-rules';
import { showPercent } from './formats';

/** What the server allows on the homepage for each kind. */
export const MOST_ON_HOME = 5;

/** Above this many percent in one step the server asks a person too. */
export const LARGE_STEP: Record<PriceKind, number> = { currency: 10, commodity: 15, share: 15 };

export const PRICE_WORDS: Record<PriceKind, { title: string; one: string; aOne: string; many: string; value: string }> = {
  currency: { title: 'Currencies', one: 'currency', aOne: 'a currency', many: 'currencies', value: 'Buying' },
  commodity: { title: 'Commodities', one: 'commodity', aOne: 'a commodity', many: 'commodities', value: 'Price' },
  share: { title: 'Shares', one: 'company', aOne: 'a company', many: 'companies', value: 'Price' },
};

export const toItemInput = ({ kind, name, code, unit, decimals, onHome, visible }: PriceItemInput): PriceItemInput => ({
  kind,
  name,
  code,
  unit,
  decimals,
  onHome,
  visible,
});
export const toSourceInput = ({ kind, name, url, enabled }: PriceSourceInput): PriceSourceInput => ({ kind, name, url, enabled });

/** The day of a moment in Ethiopia, whatever clock the admin has. Prices are kept by that day. */
export const dayInEthiopia = (time: number) => new Date(time + 3 * 3_600_000).toISOString().slice(0, 10);

const DAY = 86_400_000;
/** The site leaves out prices that are older. */
export const FRESH_DAYS = 3;

/** Whether the site still shows a price of this moment. */
export const isFresh = (asOf: string, now: number) => dayInEthiopia(Date.parse(asOf)) >= dayInEthiopia(now - FRESH_DAYS * DAY);

/** What visitors call a bank. */
export const bankName = ({ name, shortName }: Pick<PriceSource, 'name' | 'shortName'>) => shortName || name;

/** The banks a typed price can belong to. Null for the other kinds, and on a server where typed prices have no bank. */
export const banksFor = (kind: PriceKind, { items, sources }: Pick<PricesAdmin, 'items' | 'sources'>): PriceSource[] | null =>
  kind === 'currency' && ofKind(items, kind).every((item) => item.latest) ? ofKind(sources, kind) : null;

/** Whether each bank has its own currencies on the homepage. Not on an older server, and not without banks. */
export const isPerBank = (kind: PriceKind, { sources }: Pick<PricesAdmin, 'sources'>) => {
  const banks = kind === 'currency' ? sources.filter((source) => source.kind === kind) : [];
  return banks.length > 0 && banks.every(({ homeItems }) => homeItems);
};

/** The same state with another choice for one bank, as the server will answer it. */
export function withHomeItems(data: PricesAdmin, sourceId: string, homeItems: string[]): PricesAdmin {
  const sources = data.sources.map((source) => (source.id === sourceId ? { ...source, homeItems } : source));
  const anywhere = new Set(sources.flatMap((source) => source.homeItems ?? []));
  return { ...data, sources, items: data.items.map((item) => (item.kind === 'currency' ? { ...item, onHome: anywhere.has(item.id) } : item)) };
}

/** Those of one kind, in their order. */
export const ofKind = <T extends PriceItem | PriceSource>(list: readonly T[], kind: PriceKind): T[] =>
  list.filter((one) => one.kind === kind).sort((a, b) => a.position - b.position);

/**
 * The item in the list that the server takes for the same: the same code, or the same name. Spaces in the names count only
 * when both have a code of their own.
 */
export function sameItem(items: readonly PriceItem[], name: string, code: string): PriceItem | null {
  const wantedCode = code.trim().toUpperCase();
  const wanted = name.trim().toLowerCase();
  const tight = (text: string) => text.toLowerCase().replace(/\s/g, '');
  const byCode = wantedCode ? items.find((item) => item.code.toUpperCase() === wantedCode) : undefined;
  if (byCode || !wanted) return byCode ?? null;
  return (
    items.find((item) => item.name.toLowerCase() === wanted) ??
    items.find((item) => (!wantedCode || !item.code) && tight(item.name) === tight(wanted)) ??
    null
  );
}

/** "17.15% higher", or null when it is the same or there is nothing to compare with. */
export function stepWords(value: number, before: number | null): string | null {
  const percent = before === null ? null : changePercent(value, before);
  if (!percent) return null;
  return `${showPercent(Math.abs(percent)).replace('+', '')} ${percent > 0 ? 'higher' : 'lower'}`;
}

export const isLargeStep = (kind: PriceKind, value: number, before: number | null) => {
  const percent = before === null ? null : changePercent(value, before);
  return percent !== null && Math.abs(percent) > LARGE_STEP[kind];
};

/** People often leave out the first part of an address. */
export const fullAddress = (text: string) => {
  const clean = text.trim();
  return !clean || /^[a-z][a-z0-9+.-]*:/i.test(clean) ? clean : `https://${clean}`;
};
