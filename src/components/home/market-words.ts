import { formatNumber } from '@/hooks/format';
import type { Homepage, MarketGroup } from '@/lib/types';

import { banksOf } from '../bank-tabs';

export const hasMarkets = (home: Homepage) => Boolean(home.markets?.some((group) => group.items.length > 0));

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (n: number) => NUMBERS[n] ?? String(n);

function dollar(groups: MarketGroup[]): string | null {
  const group = groups.find(({ kind }) => kind === 'currency');
  const usd = group?.items.find((item) => item.code.toUpperCase() === 'USD');
  if (!usd) return null;
  // The first bank that has it, because its tab is the one that is open below.
  for (const { outlet, items } of group ? banksOf(group) : []) {
    const item = items.find(({ id }) => id === usd.id);
    if (item) return `One US dollar buys ${formatNumber(item.price.value, usd.decimals)} birr at ${outlet.name}.`;
  }
  const place = usd.price.sourceName ? ` at ${usd.price.sourceName}` : '';
  return `One US dollar buys ${formatNumber(usd.price.value, usd.decimals)} birr${place}.`;
}

function shares(groups: MarketGroup[]): string | null {
  const group = groups.find(({ kind }) => kind === 'share');
  if (!group) return null;
  const { up, down, same } = group.moves;
  const parts = [{ count: up, verb: 'rose' }, { count: down, verb: 'fell' }, { count: same, verb: 'stayed the same' }].filter(({ count }) => count > 0);
  const known = up + down + same;
  // Without a day to compare with, there is nothing to say about a share.
  if (!known) return null;
  const what = known === 1 ? 'Ethiopian share' : 'Ethiopian shares';
  if (parts.length === 1) {
    const start = known === 1 ? 'One' : known === 2 ? 'Both' : `All ${word(known)}`;
    return `${start} ${what} listed here ${parts[0].verb}.`;
  }
  const texts = parts.map(({ count, verb }) => `${word(count)} ${verb}`);
  return `Of ${word(known)} ${what} listed here, ${texts.slice(0, -1).join(', ')} and ${texts.at(-1)}.`;
}

/** The day in plain words, only from what is there. Null when nothing can be said. */
export const marketWords = (groups: MarketGroup[]): string | null =>
  [dollar(groups), shares(groups)].filter(Boolean).join(' ') || null;
