import { setResponseHeaders } from 'expo-server';

import { api } from '@/lib/api';
import type { Topic } from '@/lib/types';

import type { Answer, First } from './first-types';

// Runs only on the server, inside `loader` and `generateMetadata`, which are not part of what browsers and apps get.
// Nobody is logged in there, so the API answers with public things only. Nothing is kept after the request.

/** The API can be asleep. Past this the page goes out without its content, and the browser loads it. */
const LIMIT = 2500;

function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer from the API in ${LIMIT} ms`)), LIMIT);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Null when it failed. Called inside a promise, so that a missing setting is a failure too and not a crash. */
async function attempt<T>(load: () => Promise<T>): Promise<Answer<T> | null> {
  try {
    return { data: await inTime(Promise.resolve().then(load)) };
  } catch (error) {
    console.error('Page without its content:', error instanceof Error ? error.message : error);
    return null;
  }
}

const getTopics = () => attempt(() => api.listTopics());
type Topics = ReturnType<typeof getTopics>;

type Handed = Map<string, { answer: Promise<unknown>; topics: Topics; at: number }>;
const HANDED_FOR = 5000;
/** The page's head and its content are made by separate bundles, which only share globals. */
const handed = () => ((globalThis as { __firstAnswers?: Handed }).__firstAnswers ??= new Map());

/**
 * Asks the API for the page's head and hands the same answer to the page's `loader`, which takes it away. Also asks for
 * what else the `loader` needs, so that the page waits for the API only once.
 */
export function forHead<T>(key: string, load: () => Promise<T>): Promise<Answer<T> | null> {
  const answers = handed();
  const now = Date.now();
  for (const [old, { at }] of answers) if (now - at > HANDED_FOR) answers.delete(old);
  const answer = attempt(load);
  answers.set(key, { answer, topics: getTopics(), at: now });
  return answer;
}

/** What `forHead` left for this page, once. */
function take(key: string | null) {
  if (key === null) return undefined;
  const found = handed().get(key);
  handed().delete(key);
  return found && Date.now() - found.at <= HANDED_FOR ? found : undefined;
}

/** Expo Router always answers a page with 200. api/index.js turns this header into the status. */
function setStatus(status: 404 | 503) {
  try {
    setResponseHeaders({ 'x-page-status': String(status) });
  } catch {
    // Not every server can do this, such as the one for developing. The page itself is the same.
  }
}

const isWide = (headers: Headers | undefined) => {
  const hint = headers?.get('sec-ch-ua-mobile');
  return hint ? hint === '?0' : !/Mobi|Android|iPhone|iPod/i.test(headers?.get('user-agent') ?? 'Mobi');
};

/** The answer of a page's `loader`. `key` is that of `forHead`, when the head asks for the same thing. */
export async function firstData<T>(
  request: { headers: Headers } | undefined,
  key: string | null,
  load: () => Promise<T>,
  /** For a page about one item: without the item the answer is "not found", and without the API "try again later". */
  one = false,
): Promise<First<T>> {
  const left = take(key);
  const [found, topics] = await Promise.all([
    (left?.answer as Promise<Answer<T> | null> | undefined) ?? attempt(load),
    left?.topics ?? getTopics(),
  ]);
  if (one && !found) setStatus(503);
  else if (one && found?.data === null) setStatus(404);
  return {
    answer: found,
    topics: topics && topics.data.filter((topic: Topic) => topic.visible),
    wide: isWide(request?.headers),
  };
}
