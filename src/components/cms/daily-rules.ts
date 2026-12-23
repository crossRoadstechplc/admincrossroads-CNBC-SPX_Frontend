import type { Figure, FigureGroup, FigureValue } from '@/lib/types';

/** Above this many percent in one step, a typing mistake is more likely than a real change. */
const LARGE: Record<FigureGroup, number> = { currency: 5, shares: 10, commodities: 15, bonds: 15 };

/** The newest value before the chosen time, and one at exactly that time, which saving would replace. */
export function around(figure: Figure, history: FigureValue[] | undefined, when: Date): {
  /** Undefined while it is not known yet. */
  before: { value: number; asOf: string } | null | undefined;
  replaces: number | null;
} {
  if (figure.value === null || figure.asOf === null) return { before: null, replaces: null };
  const newest = { value: figure.value, asOf: figure.asOf };
  if (Date.parse(newest.asOf) < when.getTime()) return { before: newest, replaces: null };
  if (!history) return { before: undefined, replaces: null };
  const at = (value: FigureValue) => Date.parse(value.asOf);
  return {
    before: history.filter((v) => at(v) < when.getTime()).at(-1) ?? null,
    replaces: history.find((v) => at(v) === when.getTime())?.value ?? null,
  };
}

export function changePercent(value: number, before: number): number | null {
  return before === 0 ? null : ((value - before) / Math.abs(before)) * 100;
}

export const isUnusual = (group: FigureGroup, percent: number | null) => percent !== null && Math.abs(percent) > LARGE[group];
