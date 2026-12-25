import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from './errors';
import type { Answer } from './first-types';

type Load<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'error'; data: null; error: string }
  | { status: 'ready'; data: T; error: null };

const LOADING = { status: 'loading', data: null, error: null } as const;

/**
 * Loads one thing for a page. `fetch` must be stable (useCallback); a new one starts from scratch. `first` is the answer
 * that came with the page. If it says that there is nothing, it is asked again, because a login can change that.
 */
export function useLoad<T>(fetch: () => Promise<T>, first?: Answer<T> | null): Load<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ fetch: () => Promise<T>; attempt: number; load: Load<T> } | null>(() =>
    first ? { fetch, attempt, load: { status: 'ready', data: first.data, error: null } } : null,
  );
  const given = useRef(first && first.data !== null ? fetch : null);

  useEffect(() => {
    if (attempt === 0 && given.current === fetch) return;
    let active = true;
    fetch().then(
      (data) => active && setState({ fetch, attempt, load: { status: 'ready', data, error: null } }),
      (error) => active && setState({ fetch, attempt, load: { status: 'error', data: null, error: errorMessage(error) } }),
    );
    return () => {
      active = false;
    };
  }, [fetch, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // An answer to an earlier question is not shown.
  const load = state?.fetch === fetch && state.attempt === attempt ? state.load : LOADING;
  return { ...load, retry };
}
