import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import type { ReviewCounts } from '@/lib/types';

let counts: ReviewCounts | null = null;
let latest = 0;
const listeners = new Set<() => void>();

/** Asks again. When it fails, such as on an older server, there is simply no number. */
export async function refreshReviewCounts() {
  const mine = ++latest;
  try {
    const answer = await api.adminCountReview();
    if (mine !== latest) return;
    counts = answer;
    listeners.forEach((tell) => tell());
  } catch {
    // The page that shows the items says what is wrong.
  }
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

/** What waits for a person, for the menu and the pages. Null until it is known. */
export const useReviewCounts = () => useSyncExternalStore(subscribe, () => counts, () => null);

export const waitingCount = (c: ReviewCounts | null) => (c ? c.articles + c.videos : 0);
