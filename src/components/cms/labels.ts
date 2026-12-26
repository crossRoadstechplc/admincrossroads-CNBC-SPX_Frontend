import { LEVELS as LEARN } from '@/hooks/learn-levels';
import type { ArticleKind, FigureGroup, HomeBlock, LearnLevel, TopicSlug } from '@/lib/types';

/** With its number, because the order is what matters: "1. The basics". */
export function levelName(level: LearnLevel) {
  return `${LEARN[level].step}. ${LEARN[level].name}`;
}

/** Shown until the names from the server have arrived. */
export const TOPIC_NAMES: Record<TopicSlug, string> = {
  economics: 'Economics',
  policy: 'Policy',
  finance: 'Finance',
  markets: 'Markets',
  industries: 'Industries',
  technology: 'Technology',
};

export const KIND_NAMES: Record<ArticleKind, string> = { news: 'News', opinion: 'Opinion', explainer: 'Explainer' };

export const LEVELS = (Object.keys(LEARN) as LearnLevel[])
  .sort((a, b) => LEARN[a].step - LEARN[b].step)
  .map((value) => ({ value, label: levelName(value) }));

export const GROUPS: readonly { value: FigureGroup; label: string }[] = [
  { value: 'currency', label: 'Currencies' },
  { value: 'shares', label: 'Shares' },
  { value: 'commodities', label: 'Commodities' },
  { value: 'bonds', label: 'Bonds' },
];
export const groupName = (group: FigureGroup) => GROUPS.find((g) => g.value === group)?.label ?? group;

export const BLOCKS: Record<HomeBlock, string> = {
  stage: 'Stage video and next videos',
  board: 'Markets today',
  top: 'Top story and Today in five',
  topics: 'Follow the money (topics)',
  start: 'Start here (Learn)',
  voices: 'Voices (Opinion)',
  videos: 'Videos',
};
