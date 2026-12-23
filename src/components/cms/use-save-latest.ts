import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/hooks/errors';

/**
 * Saves a value that changes quickly, such as an order while a row is moved several places. One save runs at a time,
 * and only the newest value waits for its turn. `save` and `onFailed` may be new functions on every render.
 */
export function useSaveLatest<T>(save: (value: T) => Promise<void>, onFailed: () => void) {
  const [state, setState] = useState<{ saving: boolean; saved: boolean; error: string | null }>({
    saving: false,
    saved: false,
    error: null,
  });
  const waiting = useRef<{ value: T } | null>(null);
  const running = useRef(false);
  const latest = useRef({ save, onFailed });
  useEffect(() => {
    latest.current = { save, onFailed };
  });

  const push = useCallback(async (value: T) => {
    waiting.current = { value };
    if (running.current) return;
    running.current = true;
    setState({ saving: true, saved: false, error: null });
    try {
      while (waiting.current) {
        const next: { value: T } = waiting.current;
        waiting.current = null;
        await latest.current.save(next.value);
      }
      setState({ saving: false, saved: true, error: null });
    } catch (e) {
      waiting.current = null;
      setState({ saving: false, saved: false, error: errorMessage(e) });
      latest.current.onFailed();
    }
    running.current = false;
  }, []);

  return { ...state, push };
}
