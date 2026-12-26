import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import type { SearchGroup } from '@/lib/types';

import { errorMessage } from './errors';

/** Fewer letters than this are not searched for. */
export const MIN_LETTERS = 2;
/** How long the typing has to rest, in milliseconds. */
const REST = 250;

const clean = (text: string) => text.trim().replace(/\s+/g, ' ');
const isEnough = (query: string) => [...query].length >= MIN_LETTERS;

/** Searches while somebody types. The last answer stays until the next one is there. */
export function useSearch(initial = '') {
  const [text, setWords] = useState(initial);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ query: string; groups: SearchGroup[] } | null>(null);
  const [problem, setProblem] = useState<{ query: string; attempt: number; message: string; offline: boolean } | null>(null);
  const query = clean(text);
  const enough = isEnough(query);
  const failed = enough && problem?.query === query && problem.attempt === attempt ? problem : null;
  const retry = () => setAttempt((n) => n + 1);

  useEffect(() => {
    if (!enough) return;
    // Set to false by the next letter, so that a late answer never replaces a newer one.
    let active = true;
    const timer = setTimeout(() => {
      api.search(query).then(
        (groups) => {
          if (!active) return;
          setAnswer({ query, groups });
          setProblem(null);
        },
        (error) => {
          if (!active) return;
          const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
          setProblem({ query, attempt, message: errorMessage(error), offline });
        },
      );
    }, REST);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, enough, attempt]);

  const offline = Boolean(failed?.offline);
  useEffect(() => {
    if (!offline || typeof window === 'undefined' || !window.addEventListener) return;
    const again = () => setAttempt((n) => n + 1);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, [offline]);

  function setText(next: string) {
    setWords(next);
    // After an empty box a new search starts from nothing.
    if (!isEnough(clean(next))) setAnswer(null);
  }

  return { text, setText, query, enough, answer: enough ? answer : null, current: enough && answer?.query === query && !failed, failed, retry };
}
