import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';

import { loginHref } from '@/hooks/safe-next';
import { useSession } from '@/hooks/use-session';

import { Screen } from './screen';
import { LinkButton } from './ui/button';
import { StateBlock } from './ui/notice';

/**
 * Mounts admin screens only for admins, so nobody else even requests admin data.
 * The database refuses non-admins on its own; this is only the friendly version.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { ready, account, error, refresh } = useSession();
  const pathname = usePathname();
  if (account?.isAdmin) return children;
  return (
    <Screen title={ready ? 'No access' : 'Admin'} width="reading">
      {!ready ? (
        <StateBlock loading />
      ) : error ? (
        <StateBlock title="Your account could not be checked" message={error} onRetry={() => void refresh()} />
      ) : (
        <StateBlock title="No access" message="This page is for administrators.">
          {account ? (
            <LinkButton href="/" label="Go to the homepage" variant="secondary" />
          ) : (
            <LinkButton href={loginHref(pathname)} label="Log in" />
          )}
        </StateBlock>
      )}
    </Screen>
  );
}
