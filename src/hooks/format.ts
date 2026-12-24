export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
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

/** The day in Ethiopia, where the exchange rates come from, whatever clock the reader has. */
export function formatDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Addis_Ababa' });
}

/**
 * Date and time of a market figure. One that falls exactly on midnight UTC stands for the whole day, and so does every
 * value of an automatic figure (`daily`).
 */
export function formatAsOf(iso: string, daily = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (daily || date.getTime() % 86_400_000 === 0) return formatDay(iso);
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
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
