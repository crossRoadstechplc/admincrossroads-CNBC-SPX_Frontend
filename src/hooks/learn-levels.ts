import type { LearnLevel } from '@/lib/types';

/** The three steps of the learning path. The order is the order they are taught in. */
export const LEVELS: Record<LearnLevel, { step: number; name: string }> = {
  basics: { step: 1, name: 'The basics' },
  first: { step: 2, name: 'First steps' },
  further: { step: 3, name: 'Going further' },
};
