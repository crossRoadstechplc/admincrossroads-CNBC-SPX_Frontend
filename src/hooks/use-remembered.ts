import { useCallback, useSyncExternalStore } from 'react';

const PREFIX = 'cnbc-spx.open.';
const memory = new Map<string, boolean>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Null when nothing was chosen before. On the web this survives a reload; in the apps it lasts until the app closes. */
function read(name: string): boolean | null {
  const known = memory.get(name);
  if (known !== undefined) return known;
  try {
    const saved = window.localStorage.getItem(PREFIX + name);
    return saved === null ? null : saved === '1';
  } catch {
    return null; // No storage here, or it is blocked.
  }
}

function write(name: string, value: boolean) {
  memory.set(name, value);
  try {
    window.localStorage.setItem(PREFIX + name, value ? '1' : '0');
  } catch {
    // Remembered until the page is left.
  }
  listeners.forEach((listener) => listener());
}

/** A yes or no that this browser remembers. The server's HTML, and the first moment in the browser, use `initially`. */
export function useRemembered(name: string, initially: boolean) {
  const value = useSyncExternalStore(subscribe, () => read(name), () => null) ?? initially;
  const set = useCallback((next: boolean) => write(name, next), [name]);
  return [value, set] as const;
}
