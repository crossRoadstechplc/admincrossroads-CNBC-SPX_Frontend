import type { Metadata } from 'expo-router/server';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { ItemTags, Saved, Tag } from '@/components/cms/bits';
import { ChosenRow } from '@/components/cms/chosen-list';
import { formatRecent } from '@/components/cms/formats';
import { KIND_NAMES } from '@/components/cms/labels';
import { ListEnd } from '@/components/cms/list-end';
import { CmsPage } from '@/components/cms/page';
import { pageNames } from '@/components/cms/place-fields';
import { toForm } from '@/components/cms/article-rules';
import { refreshReviewCounts, useReviewCounts } from '@/components/cms/review-counts';
import { clearNote, readNote } from '@/components/cms/review-next';
import { TaskRow } from '@/components/cms/stat-tile';
import { useReloadOnFocus } from '@/components/cms/use-admin-data';
import { useTopicChoices } from '@/components/cms/use-topic-choices';
import { listText } from '@/components/publishing';
import { hiddenMeta } from '@/components/seo/meta';
import { sourceNames } from '@/components/sources';
import { Thumbnail } from '@/components/thumbnail';
import { Button, LinkButton } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { errorMessage } from '@/hooks/errors';
import { plural } from '@/hooks/format';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { ReviewItem } from '@/lib/types';

export function generateMetadata(): Metadata {
  return hiddenMeta('To review');
}

type Tab = 'all' | ReviewItem['type'];

export default function ReviewScreen() {
  const [tab, setTab] = useState<Tab>('all');
  const [message, setMessage] = useState(readNote);
  const counts = useReviewCounts();
  const topics = useTopicChoices();
  const fetchPage = useCallback((cursor?: string) => api.adminListReview(tab === 'all' ? undefined : tab, cursor), [tab]);
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);
  const again = useCallback(
    async (quiet?: boolean) => {
      const note = readNote();
      if (note) setMessage(note);
      clearNote();
      void refreshReviewCounts();
      await reload(quiet);
    },
    [reload],
  );
  useReloadOnFocus(again);
  // The first time, the list loads itself.
  useEffect(clearNote, []);

  const tabs = [
    { value: 'all', label: counts ? `All (${counts.articles + counts.videos})` : 'All' },
    { value: 'article', label: counts ? `Articles (${counts.articles})` : 'Articles' },
    { value: 'video', label: counts ? `Videos (${counts.videos})` : 'Videos' },
  ] as const satisfies readonly { value: Tab; label: string }[];

  return (
    <CmsPage
      title="To review"
      intro="Drafts written automatically from other outlets’ stories, and new videos from YouTube. Visitors see nothing of this until you publish it.">
      <Saved>{message}</Saved>
      {counts !== null && counts.reports > 0 && (
        <TaskRow
          text={`${plural(counts.reports, 'reported comment')} to check as well`}
          href="/admin/moderation"
          action="Check comments"
        />
      )}
      <Choice
        label="Show"
        options={tabs}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setMessage(null);
        }}
      />
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="The list could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && items.length === 0 && (
        <StateBlock
          title={tab === 'article' ? 'No articles wait for review' : tab === 'video' ? 'No videos wait for review' : 'Nothing waits for review'}
          message={
            tab === 'video'
              ? 'New videos appear here when they arrive from YouTube.'
              : 'New drafts appear here after the news outlets have been read.'
          }>
          {tab !== 'video' && <LinkButton href="/admin/outlets" label="News outlets" variant="secondary" />}
        </StateBlock>
      )}
      {status === 'ready' && items.length > 0 && (
        <View>
          {items.map((item) =>
            item.type === 'article' ? (
              <ArticleRow key={item.id} item={item} topicName={item.article.topic && topics.name(item.article.topic)} />
            ) : (
              <VideoRow
                key={item.id}
                item={item}
                onLeft={() => {
                  setItems((list) => list.filter((other) => other.id !== item.id));
                  setMessage(`Not for the site: ${item.video.title}. It stays private under Videos.`);
                  void refreshReviewCounts();
                }}
              />
            ),
          )}
        </View>
      )}
      <ListEnd
        ready={status === 'ready'}
        error={error}
        count={items.length}
        narrowed={false}
        hasMore={hasMore}
        loading={loadingMore}
        onMore={() => void loadMore()}
      />
    </CmsPage>
  );
}

function ArticleRow({ item: { id, article, notes, waitingSince }, topicName }: { item: Extract<ReviewItem, { type: 'article' }>; topicName: string | null }) {
  const pages = pageNames(toForm(article), notes, topicName);
  return (
    <ChosenRow
      title={article.title}
      note={[`Arrived ${formatRecent(waitingSince)}`, sourceNames(article.sources)].filter(Boolean).join(' · ')}
      tags={
        <>
          <Tag>{KIND_NAMES[article.kind]}</Tag>
          {topicName && <Tag>{topicName}</Tag>}
          {notes.warnings.length > 0 && <Tag tone="warning">{plural(notes.warnings.length, 'warning')}</Tag>}
          <ItemTags isSample={article.isSample} />
        </>
      }
      actions={
        <LinkButton
          href={{ pathname: '/admin/review/[id]', params: { id } }}
          label="Review"
          compact
          aria-label={`Review ${article.title}`}
        />
      }>
      <AppText variant="small" numberOfLines={3}>
        {article.summary}
      </AppText>
      {pages.length > 0 && <AppText variant="small">Suggested for: {listText(pages)}.</AppText>}
    </ChosenRow>
  );
}

function VideoRow({ item: { id, video, waitingSince }, onLeft }: { item: Extract<ReviewItem, { type: 'video' }>; onLeft: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leaveOut() {
    setBusy(true);
    setError(null);
    try {
      await api.adminRejectReviewed(id);
      onLeft();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <ChosenRow
      title={video.title}
      note={`Arrived ${formatRecent(waitingSince)}`}
      picture={<Thumbnail content={video} />}
      tags={
        <>
          <Tag>Video</Tag>
          <ItemTags visibility={video.visibility} isSample={video.isSample} />
        </>
      }
      actions={
        <>
          <LinkButton
            href={{ pathname: '/admin/videos/[id]', params: { id } }}
            label="Open"
            compact
            aria-label={`Open ${video.title}`}
          />
          <Button
            label="Not for the site"
            variant="ghost"
            compact
            aria-label={`Not for the site: ${video.title}`}
            loading={busy}
            onPress={() => void leaveOut()}
          />
        </>
      }>
      {error && <Notice tone="error">{error}</Notice>}
    </ChosenRow>
  );
}
