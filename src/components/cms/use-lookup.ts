import { useCallback, useEffect, useRef, useState } from 'react';

/** Undefined while loading, null when it no longer exists, 'error' when it could not be loaded. */
export type Found<T> = T | null | undefined | 'error';

/** Looks up the items behind chosen ids. `get` must be stable. */
export function useLookup<T extends { id: string }>(ids: (string | null)[], get: (id: string) => Promise<T | null>) {
  const [found, setFound] = useState<Record<string, T | null | 'error'>>({});
  const asked = useRef(new Set<string>());
  const key = [...new Set(ids.filter(Boolean))].join(' ');

  useEffect(() => {
    for (const id of key ? key.split(' ') : []) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      get(id).then(
        (item) => setFound((all) => ({ ...all, [id]: item })),
        () => setFound((all) => ({ ...all, [id]: 'error' })),
      );
    }
  }, [key, get]);

  /** Saves asking for something a list has already brought. */
  const remember = useCallback((item: T) => {
    asked.current.add(item.id);
    setFound((all) => ({ ...all, [item.id]: item }));
  }, []);

  return { find: (id: string): Found<T> => found[id], remember };
}
