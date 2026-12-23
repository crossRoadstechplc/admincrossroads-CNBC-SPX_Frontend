import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api } from '@/lib/api';
import type { YouTubeConnection } from '@/lib/types';

import { errorMessage } from './errors';

/** Whether the server may read captions from YouTube. Checked again each time the page comes back into view. */
export function useYouTubeConnection() {
  const [connection, setConnection] = useState<YouTubeConnection | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Counts checks and changes, so a slow answer cannot overwrite a newer one.
  const version = useRef(0);

  /** The connection, or null when it could not be checked or the answer came too late. */
  const refresh = useCallback(async (): Promise<YouTubeConnection | null> => {
    const run = ++version.current;
    try {
      const result = await api.adminGetYouTubeConnection();
      if (run !== version.current) return null;
      setConnection(result);
      setError(null);
      return result;
    } catch (e) {
      if (run === version.current) setError(errorMessage(e));
      return null;
    }
  }, []);

  /** For after a change made here, which the server has already confirmed. */
  const replace = useCallback((next: YouTubeConnection) => {
    version.current++;
    setConnection(next);
    setError(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => {
        version.current++;
      };
    }, [refresh]),
  );

  return { connection, error, refresh, replace };
}
