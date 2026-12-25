import type { Topic } from '@/lib/types';

/** Something that was loaded. The data itself can be null, for something that does not exist. */
export interface Answer<T> {
  data: T;
}

/** What the server puts into a page's HTML: its content, so that search engines and people see it straight away. */
export interface First<T> {
  /** Null when the API did not answer in time. The page then loads it in the browser. */
  answer: Answer<T> | null;
  /** The topics that visitors may see, for the labels and the footer. */
  topics: Topic[] | null;
  /** A guess from the browser's name, so that the first drawing is already close to the right layout. */
  wide: boolean;
}
