import { useNavigation, useRouter } from 'expo-router';

import { ApiError } from '@/lib/types';

import { loginHref, type LoginReason } from './safe-next';
import { useSession } from './use-session';

/** For actions that need an account: takes logged-out people to the login page, and from there back to `path`, this page's address. */
export function useLoginGate(path: string) {
  const session = useSession();
  const navigation = useNavigation();
  const router = useRouter();

  function goToLogin(reason: LoginReason) {
    // Ignores a second quick press, and an answer that arrives after the person has moved on to another page.
    if (navigation.isFocused()) router.push(loginHref(path, { reason }));
  }

  return {
    ...session,
    /** True when the action may go ahead. Until the session is known, a press does nothing. */
    allow(reason: LoginReason, onProblem: (message: string) => void): boolean {
      if (session.account) return true;
      if (!session.ready) return false;
      if (session.error) {
        // The check failed, so this person may well be logged in.
        onProblem(session.error);
        void session.refresh();
      } else {
        goToLogin(reason);
      }
      return false;
    },
    /** Handles a call refused because the session has ended. False for any other error. */
    async loggedOut(error: unknown): Promise<boolean> {
      if (!(error instanceof ApiError) || error.code !== 'unauthorized') return false;
      await session.end();
      goToLogin('expired');
      return true;
    },
  };
}
