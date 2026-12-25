const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Ethiopia is three hours ahead of UTC all year. */
const ADDIS = 3 * 3_600_000;

/**
 * The day in Ethiopia, whatever clock the reader has: "24 Dec 2026". Written out here because the server and the browser
 * must come to exactly the same text.
 */
export function formatDate(iso: string): string {
  const date = new Date(Date.parse(iso) + ADDIS);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** The time in Ethiopia: "14:05". */
export function formatTime(iso: string): string {
  const date = new Date(Date.parse(iso) + ADDIS);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(11, 16);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`;
}

/** 1234 becomes 1.2K. Rounds down, so that it never says more than there are. */
export function formatShort(count: number): string {
  for (const [size, letter] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
    if (count < size) continue;
    const step = count < size * 10 ? 10 : 1;
    return `${Math.floor((count * step) / size) / step}${letter}`;
  }
  return String(count);
}

/**
 * Date and time of a market figure, in East Africa Time. One that falls exactly on midnight UTC stands for the whole day,
 * and so does every value of an automatic figure (`daily`).
 */
export function formatAsOf(iso: string, daily = false): string {
  const day = formatDate(iso);
  if (!day || daily || Date.parse(iso) % 86_400_000 === 0) return day;
  return `${day}, ${formatTime(iso)} EAT`;
}

export function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** "%" belongs right behind the number; other units are written after it. */
export function formatValue(value: number, decimals: number, unit: string): string {
  const number = formatNumber(value, decimals);
  return unit === '%' ? `${number}%` : unit ? `${number} ${unit}` : number;
}

export function formatChange(percent: number): string {
  const rounded = Math.round(percent * 100) / 100;
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(2)}%`;
}
