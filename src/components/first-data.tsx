import type { ReactNode } from 'react';

import type { Answer } from '@/hooks/first-types';

/** Only the website is drawn on a server. The apps load everything themselves. */
export function FirstData<T>({ children }: { children: (answer: Answer<T> | null) => ReactNode }) {
  return children(null);
}
