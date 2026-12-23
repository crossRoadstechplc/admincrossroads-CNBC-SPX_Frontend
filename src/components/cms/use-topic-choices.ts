import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import type { Topic, TopicSlug } from '@/lib/types';

import { TOPIC_NAMES } from './labels';

const SLUGS = Object.keys(TOPIC_NAMES) as TopicSlug[];

/** The topics for choosing from, with the names given to them under Topics. */
export function useTopicChoices() {
  const [topics, setTopics] = useState<Topic[] | null>(null);

  useEffect(() => {
    let active = true;
    // The usual names are good enough if this fails.
    api.adminListTopics().then((list) => active && setTopics(list), () => {});
    return () => {
      active = false;
    };
  }, []);

  const name = (slug: TopicSlug) => topics?.find((t) => t.slug === slug)?.name || TOPIC_NAMES[slug];
  const slugs = topics?.length ? topics.map((t) => t.slug) : SLUGS;
  return { name, options: slugs.map((slug) => ({ value: slug, label: name(slug) })) };
}
