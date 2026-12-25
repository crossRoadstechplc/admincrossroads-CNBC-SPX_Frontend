import { formatDate, formatTime } from '@/hooks/format';
import type { Page } from '@/lib/types';

const two = (n: number) => String(n).padStart(2, '0');

/** Only the time for today, otherwise the date too. For short lines about the last check. */
export function formatRecent(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : formatDateTime(iso);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const MINUTE = 60_000;

/**
 * A time that something must not be tried before, in Ethiopia whatever clock the reader has: up to the next full minute,
 * with the day as seen from `now`. Null when there is no such time, or when it has passed.
 */
export function formatNotBefore(iso: string | null | undefined, now: number): { time: string; day: string } | null {
  const at = Math.ceil(Date.parse(iso ?? '') / MINUTE) * MINUTE;
  if (!(at > now)) return null;
  const rounded = new Date(at).toISOString();
  const date = formatDate(rounded);
  const isDay = (days: number) => date === formatDate(new Date(now + days * 1440 * MINUTE).toISOString());
  return { time: formatTime(rounded), day: isDay(0) ? 'today' : isDay(1) ? 'tomorrow' : `on ${date}` };
}

/** 95 becomes "1:35", and 3700 "1:01:40". */
export function toClock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = two(whole % 60);
  return h ? `${h}:${two(m)}:${s}` : `${m}:${s}`;
}

/** Reads "1:35" or "1:01:40" as seconds. Null when it is not a time. */
export function fromClock(text: string): number | null {
  const parts = text.trim().split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\d{1,3}$/.test(p))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((n) => n > 59)) return null;
  return numbers.reduce((total, n) => total * 60 + n, 0);
}

/** Reads "1,234.5". A single comma may be meant as a decimal point, so that is refused rather than guessed. */
export function readNumber(text: string): number | null {
  const clean = text.replace(/[\s\u00a0]/g, '').replace(/^\u2212/, '-');
  if (!/^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(clean)) return null;
  return Number(clean.replaceAll(',', ''));
}

export function showNumber(value: number, decimals: number): string {
  return value.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function showPercent(percent: number): string {
  const sign = percent > 0 ? '+' : percent < 0 ? '\u2212' : '';
  return `${sign}${Math.abs(percent).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

/** This computer's date and time, as the date and time fields hold them. */
export function toLocalParts(date: Date): { date: string; time: string } {
  return {
    date: `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`,
    time: `${two(date.getHours())}:${two(date.getMinutes())}`,
  };
}

export function fromLocalParts(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date.trim());
  const t = /^(\d\d?):(\d\d)$/.exec(time.trim());
  if (!d || !t) return null;
  const result = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  const back = toLocalParts(result);
  return back.date === date.trim() && back.time === `${two(Number(t[1]))}:${t[2]}` ? result : null;
}

/** A new list with one item moved. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function matches(search: string, ...texts: (string | null | undefined)[]): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const all = texts.filter(Boolean).join(' ').toLowerCase();
  return words.every((word) => all.includes(word));
}

const MOST_PAGES = 50;

/** Every page of a list, for counts and for lists that must be complete to be put in order. */
export async function loadAll<T>(fetchPage: (cursor?: string) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MOST_PAGES; i++) {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return items;
}
