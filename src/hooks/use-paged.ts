import { useCallback, useEffect, useRef, useState } from 'react';

import type { Page } from '@/lib/types';

import { errorMessage } from './errors';

interface State<T> {
  items: T[];
  cursor: string | null;
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  loadingMore: boolean;
}

/**
 * Loads a cursor-paged list. `fetchPage` must be stable (useCallback or an api method wrapper). `first` is the first
 * part when it came with the page, which is then not loaded again.
 */
export function usePaged<T extends { id: string }>(fetchPage: (cursor?: string) => Promise<Page<T>>, first?: Page<T> | null) {
  const [state, setState] = useState<State<T>>({
    items: first?.items ?? [],
    cursor: first?.nextCursor ?? null,
    status: first ? 'ready' : 'loading',
    error: null,
    loadingMore: false,
  });
  const given = useRef(first ? fetchPage : null);
  const run = useRef(0);

  /** `quiet` keeps the current items on screen while loading. */
  const reload = useCallback(
    async (quiet = false) => {
      const mine = ++run.current;
      if (!quiet) setState((s) => ({ ...s, status: 'loading', error: null }));
      try {
        const page = await fetchPage();
        if (mine !== run.current) return;
        setState({ items: page.items, cursor: page.nextCursor, status: 'ready', error: null, loadingMore: false });
      } catch (error) {
        if (mine !== run.current) return;
        setState((s) => ({
          ...s,
          status: quiet && s.status === 'ready' ? 'ready' : 'error',
          error: errorMessage(error),
          loadingMore: false,
        }));
      }
    },
    [fetchPage],
  );

  const loadMore = useCallback(async () => {
    if (!state.cursor || state.loadingMore) return;
    const mine = run.current;
    setState((s) => ({ ...s, loadingMore: true, error: null }));
    try {
      const page = await fetchPage(state.cursor);
      if (mine !== run.current) return;
      setState((s) => {
        const seen = new Set(s.items.map((item) => item.id));
        return {
          ...s,
          items: [...s.items, ...page.items.filter((item) => !seen.has(item.id))],
          cursor: page.nextCursor,
          loadingMore: false,
        };
      });
    } catch (error) {
      if (mine === run.current) setState((s) => ({ ...s, loadingMore: false, error: errorMessage(error) }));
    }
  }, [fetchPage, state.cursor, state.loadingMore]);

  const setItems = useCallback(
    (update: (items: T[]) => T[]) => setState((s) => ({ ...s, items: update(s.items) })),
    [],
  );

  useEffect(() => {
    if (given.current !== fetchPage) void reload();
    return () => {
      // A counter, not a node: raising the latest value is what drops a page still loading.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++;
    };
  }, [reload, fetchPage]);

  return { ...state, hasMore: state.cursor !== null, reload, loadMore, setItems };
}
