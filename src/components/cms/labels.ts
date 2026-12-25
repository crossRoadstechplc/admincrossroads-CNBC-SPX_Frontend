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

export const BLOCKS: Record<HomeBlock, { name: string; about: string }> = {
  stage: { name: 'Stage', about: 'The large looping video, with three next videos.' },
  board: { name: 'Markets today', about: 'Currencies, commodities and shares marked for the homepage under Prices. Until there are any, the figures from Market data.' },
  top: { name: 'Top story and Today in five', about: 'The top story beside up to five short lines.' },
  topics: { name: 'Follow the money', about: 'Each topic with a video, an article and an explainer.' },
  start: { name: 'Start here', about: 'The learning path, from the explainers.' },
  voices: { name: 'Voices', about: 'The newest opinion articles.' },
  videos: { name: 'Videos', about: 'The newest videos.' },
};
