import type { Metadata } from 'expo-router/server';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Column, Columns, ItemTags } from '@/components/cms/bits';
import { ChosenRow } from '@/components/cms/chosen-list';
import { DeleteDialog } from '@/components/cms/delete-dialog';
import { matches } from '@/components/cms/formats';
import { KIND_NAMES, levelName } from '@/components/cms/labels';
import { ListEnd } from '@/components/cms/list-end';
import { CmsPage } from '@/components/cms/page';
import { Select } from '@/components/cms/select';
import { useReloadOnFocus } from '@/components/cms/use-admin-data';
import { useTopicChoices } from '@/components/cms/use-topic-choices';
import { Picture } from '@/components/thumbnail';
import { Button, LinkButton } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { VisibilitySwitch } from '@/components/visibility-switch';
import { APP_NAME, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { ArticleKind, ArticleSummary, TopicSlug, Visibility } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Articles | ${APP_NAME}`, robots: { index: false } };
}

const KIND_OPTIONS = [
  { value: '', label: 'All kinds' },
  { value: 'news', label: 'News' },
  { value: 'opinion', label: 'Opinion' },
  { value: 'explainer', label: 'Explainers' },
] as const satisfies readonly { value: ArticleKind | ''; label: string }[];
const SHOWN_OPTIONS = [
  { value: '', label: 'Private and public' },
  { value: 'private', label: 'Private only' },
  { value: 'public', label: 'Public only' },
] as const satisfies readonly { value: Visibility | ''; label: string }[];

export default function ArticlesScreen() {
  const [kind, setKind] = useState<ArticleKind | ''>('');
  const [topic, setTopic] = useState<TopicSlug | ''>('');
  const [visibility, setVisibility] = useState<Visibility | ''>('');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<ArticleSummary | null>(null);
  const topics = useTopicChoices();
  const fetchPage = useCallback(
    (cursor?: string) => api.adminListArticles({ kind: kind || undefined, topic: topic || undefined }, cursor),
    [kind, topic],
  );
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);

  useReloadOnFocus(reload);

  const shown = items.filter(
    (a) => (!visibility || a.visibility === visibility) && matches(search, a.title, a.summary, a.writer?.name),
  );
  const narrowed = Boolean(search.trim() || visibility);
  const filtered = narrowed || Boolean(kind || topic);

  return (
    <CmsPage
      title="Articles"
      intro="News, opinion and explainers."
      action={<LinkButton href={{ pathname: '/admin/articles/new', params: kind ? { kind } : {} }} label="Write an article" compact />}>
      <Columns>
        <Column wide>
          <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} inputMode="search" />
        </Column>
        <Column>
          <Select label="Kind" options={KIND_OPTIONS} value={kind} onChange={setKind} />
        </Column>
        <Column>
          <Select<TopicSlug | ''>
            label="Topic"
            options={[{ value: '', label: 'All topics' }, ...topics.options]}
            value={topic}
            onChange={setTopic}
          />
        </Column>
        <Column>
          <Select label="Shown to" options={SHOWN_OPTIONS} value={visibility} onChange={setVisibility} />
        </Column>
      </Columns>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Articles could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && shown.length === 0 && (
        <StateBlock
          title={filtered ? 'No articles match' : 'No articles yet'}
          message={filtered ? 'Try fewer filters or other words.' : 'Write one to get started.'}
        />
      )}
      {status === 'ready' && shown.length > 0 && (
        <View>
          {shown.map((article) => (
            <Row
              key={article.id}
              article={article}
              topicName={article.topic ? topics.name(article.topic) : null}
              onChange={(updated) => setItems((list) => list.map((a) => (a.id === updated.id ? updated : a)))}
              onDelete={() => setDeleting(article)}
            />
          ))}
        </View>
      )}
      <ListEnd
        ready={status === 'ready'}
        error={error}
        count={items.length}
        narrowed={narrowed}
        hasMore={hasMore}
        loading={loadingMore}
        onMore={() => void loadMore()}
      />
      <DeleteDialog
        item={deleting}
        title="Delete this article?"
        message={(item) => `"${item.title}" will be removed with its comments and likes. This cannot be undone.`}
        onDelete={async (item) => {
          await api.adminDeleteArticle(item.id);
          setItems((list) => list.filter((a) => a.id !== item.id));
        }}
        onClose={() => setDeleting(null)}
      />
    </CmsPage>
  );
}

function Row({
  article,
  topicName,
  onChange,
  onDelete,
}: {
  article: ArticleSummary;
  topicName: string | null;
  onChange: (article: ArticleSummary) => void;
  onDelete: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(isPublic: boolean) {
    setBusy(true);
    setError(null);
    try {
      onChange(await api.adminUpdateArticle(article.id, { visibility: isPublic ? 'public' : 'private' }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  const about = [
    KIND_NAMES[article.kind],
    article.level && levelName(article.level),
    topicName,
    article.writer?.name,
    formatDate(article.publishedAt ?? article.createdAt),
  ].filter(Boolean);
  return (
    <ChosenRow
      title={article.title}
      note={about.join(' · ')}
      picture={<Picture imageUrl={article.imageUrl} youtubeId={article.youtubeId} topic={article.topic} />}
      tags={<ItemTags isSample={article.isSample} />}
      actions={
        <View style={styles.actions}>
          <VisibilitySwitch
            isPublic={article.visibility === 'public'}
            label={`Public: ${article.title}`}
            disabled={busy}
            onChange={(next) => void toggle(next)}
          />
          <LinkButton
            href={{ pathname: '/admin/articles/[id]', params: { id: article.id } }}
            label="Edit"
            variant="secondary"
            compact
            aria-label={`Edit ${article.title}`}
          />
          <Button label="Delete" variant="ghost" compact aria-label={`Delete ${article.title}`} onPress={onDelete} />
        </View>
      }>
      {error && (
        <Notice tone="error">
          {error} {article.visibility === 'private' ? 'Open the article to see what is missing.' : ''}
        </Notice>
      )}
    </ChosenRow>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
