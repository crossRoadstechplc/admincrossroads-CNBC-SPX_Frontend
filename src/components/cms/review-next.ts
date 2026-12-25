import type { Href } from 'expo-router';

import { api } from '@/lib/api';

let note: string | null = null;

/** What was just done, said on the page that opens next. */
export const leaveNote = (text: string) => {
  note = text;
};
/** For the first drawing. `clearNote` follows, so that it is said only once. */
export const readNote = () => note;
export function clearNote() {
  note = null;
}

/**
 * The next article after the one that was just handled: the one that has waited a little longer, as in the list, or else
 * the first one. The list itself when there is none, or when it cannot be loaded.
 */
export async function nextReview(done: { id: string; waitingSince: string }): Promise<Href> {
  try {
    const { items } = await api.adminListReview('article');
    const waiting = items.filter((item) => item.id !== done.id);
    const next = waiting.find((item) => item.waitingSince < done.waitingSince) ?? waiting[0];
    if (next) return { pathname: '/admin/review/[id]', params: { id: next.id } };
  } catch {
    // The list says what is wrong.
  }
  return '/admin/review';
}
