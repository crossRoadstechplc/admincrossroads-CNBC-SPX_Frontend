import { usePathname } from 'expo-router';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';
import type { Topic, TopicSlug } from '@/lib/types';

interface Topics {
  /** Topics that visitors may see, in order. Null until they are known. */
  topics: Topic[] | null;
  failed: boolean;
  retry: () => void;
  /** The topic's name, or undefined when it has none or is hidden. */
  nameOf: (slug: TopicSlug | null) => string | undefined;
}

const TopicsContext = createContext<Topics | null>(null);

/** Loads the topics once for the menu, the footer and the labels on stories. */
export function TopicsProvider({ children }: { children: ReactNode }) {
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Read again on the way back from the admin pages, where topics can be renamed or hidden.
  const inAdmin = usePathname().startsWith('/admin');

  useEffect(() => {
    if (inAdmin) return;
    let active = true;
    // Called inside a promise, so that a missing setting is an error to show and not a crash.
    Promise.resolve()
      .then(() => api.listTopics())
      .then(
        (list) => {
          if (!active) return;
          setTopics(list.filter((topic) => topic.visible));
          setFailed(false);
        },
        () => active && setFailed(true),
      );
    return () => {
      active = false;
    };
  }, [attempt, inAdmin]);

  const value = useMemo<Topics>(
    () => ({
      topics,
      failed: failed && !topics,
      retry: () => {
        setFailed(false);
        setAttempt((n) => n + 1);
      },
      nameOf: (slug) => topics?.find((topic) => topic.slug === slug)?.name,
    }),
    [topics, failed],
  );
  return <TopicsContext value={value}>{children}</TopicsContext>;
}

/** Topics that came with the page, used inside it until the ones above have been loaded. */
export function KnownTopics({ topics, children }: { topics: Topic[] | null; children: ReactNode }) {
  const loaded = useTopics();
  const value = useMemo<Topics>(
    () =>
      loaded.topics || !topics
        ? loaded
        : { ...loaded, topics, failed: false, nameOf: (slug) => topics.find((topic) => topic.slug === slug)?.name },
    [loaded, topics],
  );
  return <TopicsContext value={value}>{children}</TopicsContext>;
}

export function useTopics(): Topics {
  const topics = use(TopicsContext);
  if (!topics) throw new Error('useTopics needs a TopicsProvider');
  return topics;
}
