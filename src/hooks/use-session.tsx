import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';
import { ApiError, type CurrentUser } from '@/lib/types';

import { errorMessage } from './errors';

interface Session {
  /** False until the first check has finished. */
  ready: boolean;
  /** The logged-in person, or null when logged out. */
  account: CurrentUser | null;
  error: string | null;
  refresh(): Promise<void>;
  /** Forgets a session that the server no longer accepts. */
  end(): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ ready: boolean; user: CurrentUser | null; error: string | null }>({
    ready: false,
    user: null,
    error: null,
  });
  // Counts changes, so a slow check cannot overwrite a newer sign-in or sign-out.
  const version = useRef(0);

  const refresh = useCallback(async () => {
    const run = ++version.current;
    try {
      const user = await api.getCurrentUser();
      if (run === version.current) setState({ ready: true, user, error: null });
    } catch (error) {
      // An ended session is the same as being logged out, not a failure to report.
      const ended = error instanceof ApiError && error.code === 'unauthorized';
      if (run === version.current) setState((s) => ({ ...s, ready: true, error: ended ? null : errorMessage(error) }));
    }
  }, []);

  const end = useCallback(async () => {
    try {
      await api.signOut();
    } catch {
      // The server has already ended it.
    }
    version.current++;
    setState({ ready: true, user: null, error: null });
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    try {
      stop = api.onAuthChange((user) => {
        // A failed profile lookup also arrives as null, so check before treating it as signed out.
        if (!user) return void refresh();
        version.current++;
        setState({ ready: true, user, error: null });
      });
    } catch {
      // refresh() below reports the same problem.
    }
    void refresh();
    return () => stop?.();
  }, [refresh]);

  const value = useMemo(
    () => ({ ready: state.ready, account: state.user, error: state.error, refresh, end }),
    [state, refresh, end],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider');
  return session;
}
