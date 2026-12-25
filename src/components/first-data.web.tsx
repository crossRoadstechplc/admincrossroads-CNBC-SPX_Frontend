import { useLoaderData, usePathname } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';

import type { Answer, First } from '@/hooks/first-types';
import { AssumeWide } from '@/hooks/use-breakpoint';
import { KnownTopics } from '@/hooks/use-topics';

/** The address the browser opened, whose content came inside the HTML. Forgotten once it has been used. */
let opened = typeof window === 'undefined' ? null : window.location.pathname;

/** Where the content waits between the two parts below. */
class Slot<T> {
  private first: First<T> | null = null;
  put(first: First<T> | null) {
    this.first = first;
  }
  look() {
    return this.first;
  }
}

/**
 * Gives a page the content that the server put into its HTML, or null for a page that is opened inside the site, which
 * loads its content itself. The route needs a `loader` that answers with `firstData`.
 *
 * Expo Router's `useLoaderData` would ask the server again whenever the address changes, and show nothing until the
 * answer is there. So it is used for the first drawing only, by a part of its own that is then taken away. The page
 * beside it keeps its state.
 */
export function FirstData<T>({ children }: { children: (answer: Answer<T> | null) => ReactNode }) {
  const pathname = usePathname();
  const [slot] = useState(() => new Slot<T>());
  const [taking, setTaking] = useState(() => typeof window === 'undefined' || opened === pathname);
  return (
    <>
      {taking && <Take slot={slot} onTaken={() => setTaking(false)} />}
      <Use slot={slot}>{children}</Use>
    </>
  );
}

/** Drawn before `Use`, on the server as well as in the browser. */
function Take<T>({ slot, onTaken }: { slot: Slot<T>; onTaken: () => void }) {
  slot.put(useLoaderData<() => First<T> | null>());
  useEffect(() => {
    opened = null;
    onTaken();
    // Once is enough: the parent then stops drawing this part.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function Use<T>({ slot, children }: { slot: Slot<T>; children: (answer: Answer<T> | null) => ReactNode }) {
  const [first] = useState(() => slot.look());
  return (
    <AssumeWide value={first?.wide ?? false}>
      <KnownTopics topics={first?.topics ?? null}>{children(first?.answer ?? null)}</KnownTopics>
    </AssumeWide>
  );
}
