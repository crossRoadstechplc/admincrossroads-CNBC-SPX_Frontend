import { useCallback, useRef } from 'react';

import { api } from '@/lib/api';

import { useAdminData } from './use-admin-data';

const load = () => api.adminGetPrices();

/** The state of the prices page, which every change on it may alter in several places. */
export function usePrices() {
  const { data, error, retry, refresh: reload, setData } = useAdminData(load, { onFocus: true });
  /** Changes on their way to the server. An answer from before they arrived would undo them on the screen. */
  const sending = useRef(0);

  const refresh = useCallback(async () => {
    if (!sending.current) await reload();
  }, [reload]);

  const send = useCallback(async (change: () => Promise<void>) => {
    sending.current++;
    try {
      await change();
    } finally {
      sending.current--;
    }
  }, []);

  const work = useCallback(
    async (change: () => Promise<void>) => {
      await send(change);
      await refresh();
    },
    [send, refresh],
  );

  return { data, error, retry, refresh, setData, send, work };
}
