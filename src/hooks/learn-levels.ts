import type { LearnLevel } from '@/lib/types';

/** The three steps of the learning path. The order is the order they are taught in. */
export const LEVELS: Record<LearnLevel, { step: number; name: string; text: string }> = {
  basics: { step: 1, name: 'The basics', text: 'What money, markets and shares are.' },
  first: { step: 2, name: 'First steps', text: 'What to know before you invest.' },
  further: { step: 3, name: 'Going further', text: 'How to read the news behind the numbers.' },
};
