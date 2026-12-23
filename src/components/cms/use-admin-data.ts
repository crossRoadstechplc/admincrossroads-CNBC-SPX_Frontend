import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/hooks/errors';

interface State<T> {
  data: T | null;
  /** Of the first load, or of a quiet refresh while the older data stays on screen. */
  error: string | null;
}

/**
 * Loads one thing for a screen. `load` must be stable. `onFocus` loads it again, quietly, on the way back to the
 * screen; leave it off where that would replace something being edited.
 */
export function useAdminData<T>(load: () => Promise<T>, { onFocus = false }: { onFocus?: boolean } = {}) {
  const [state, setState] = useState<State<T>>({ data: null, error: null });
  const run = useRef(0);
  const seen = useRef(false);

  const refresh = useCallback(async () => {
    const mine = ++run.current;
    try {
      const data = await load();
      if (mine === run.current) setState({ data, error: null });
    } catch (e) {
      if (mine === run.current) setState((s) => ({ ...s, error: errorMessage(e) }));
    }
  }, [load]);

  const retry = useCallback(() => {
    setState({ data: null, error: null });
    void refresh();
  }, [refresh]);

  /** Shows a change the server has confirmed. Drops any answer still on its way, which would be older. */
  const setData = useCallback((update: (data: T) => T) => {
    run.current++;
    setState((s) => (s.data === null ? s : { data: update(s.data), error: null }));
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      // A counter, not a node: raising the latest value is what drops an answer still on its way.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++;
    };
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      if (seen.current && onFocus) void refresh();
      seen.current = true;
    }, [onFocus, refresh]),
  );

  return { ...state, refresh, retry, setData };
}

/** Refreshes a paged list, quietly, on the way back to its screen. A list stays mounted under an editor. */
export function useReloadOnFocus(reload: (quiet?: boolean) => Promise<void>) {
  const last = useRef<typeof reload | null>(null);
  useFocusEffect(
    useCallback(() => {
      // The first time, and after a change of filter, the list is already loading.
      if (last.current === reload) void reload(true);
      last.current = reload;
    }, [reload]),
  );
}
