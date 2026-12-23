import type { Metadata } from 'expo-router/server';
import { useState } from 'react';

import { loadAll } from '@/components/cms/formats';
import { LEVELS } from '@/components/cms/labels';
import { LearnOrder } from '@/components/cms/learn-order';
import { CmsPage } from '@/components/cms/page';
import { useAdminData } from '@/components/cms/use-admin-data';
import { useTopicChoices } from '@/components/cms/use-topic-choices';
import { WordList } from '@/components/cms/word-list';
import { LinkButton } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { StateBlock } from '@/components/ui/notice';
import { APP_NAME } from '@/constants/theme';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return { title: `Learn settings | ${APP_NAME}`, robots: { index: false } };
}

const TABS = [
  { value: 'order', label: 'Reading order' },
  { value: 'words', label: 'Word list' },
] as const;

/** `at` tells one answer from the next, so that the lists start again from the newest one. */
async function load() {
  const [path, all] = await Promise.all([
    api.getLearnPath(),
    loadAll((cursor) => api.adminListArticles({ kind: 'explainer' }, cursor)),
  ]);
  return { path, hidden: all.filter((a) => a.visibility === 'private'), at: Date.now() };
}

export default function LearnScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('order');
  return (
    <CmsPage
      title="Learn"
      intro="The learning path and the word list."
      action={<LinkButton href={{ pathname: '/admin/articles/new', params: { kind: 'explainer' } }} label="Write an explainer" compact />}>
      <Choice label="Part of Learn" options={TABS} value={tab} onChange={setTab} />
      {tab === 'order' ? <Order /> : <WordList />}
    </CmsPage>
  );
}

function Order() {
  const { data, error, retry, refresh } = useAdminData(load, { onFocus: true });
  const topics = useTopicChoices();
  if (error && !data) return <StateBlock title="The explainers could not be loaded" message={error} onRetry={retry} />;
  if (!data) return <StateBlock loading />;
  const unplaced = data.hidden.filter((a) => !a.level).length;
  return (
    <>
      {LEVELS.map(({ value: level }) => (
        <LearnOrder
          key={`${level} ${data.path.find((p) => p.level === level)?.articles.map((a) => a.id).join(' ')}`}
          level={level}
          articles={data.path.find((p) => p.level === level)?.articles ?? []}
          hidden={data.hidden.filter((a) => a.level === level)}
          topicName={topics.name}
          onReload={() => void refresh()}
        />
      ))}
      {unplaced > 0 && (
        <StateBlock
          title={unplaced === 1 ? 'One explainer has no level yet' : `${unplaced} explainers have no level yet`}
          message="They are private. Choose a level in the article to place them."
        />
      )}
    </>
  );
}
