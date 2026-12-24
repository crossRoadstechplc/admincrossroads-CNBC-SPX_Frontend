import type { Metadata } from 'expo-router/server';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Column, Columns, ItemTags } from '@/components/cms/bits';
import { DeleteDialog } from '@/components/cms/delete-dialog';
import { matches } from '@/components/cms/formats';
import { ListEnd } from '@/components/cms/list-end';
import { CmsPage } from '@/components/cms/page';
import { PanelGroup } from '@/components/cms/panel';
import { Select } from '@/components/cms/select';
import { useReloadOnFocus } from '@/components/cms/use-admin-data';
import { useTopicChoices } from '@/components/cms/use-topic-choices';
import { YouTubeFeed } from '@/components/cms/youtube-feed';
import { hasTranscript, listText, missingForPublic } from '@/components/publishing';
import { Thumbnail } from '@/components/thumbnail';
import { Button, LinkButton } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Views } from '@/components/ui/views';
import { VisibilitySwitch } from '@/components/visibility-switch';
import { YouTubeConnectionPanel } from '@/components/youtube-connection-panel';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate, plural } from '@/hooks/format';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { Content, TopicSlug, Visibility } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Videos | ${APP_NAME}`, robots: { index: false } };
}

const SHOWN_OPTIONS = [
  { value: '', label: 'Private and public' },
  { value: 'private', label: 'Private only' },
  { value: 'public', label: 'Public only' },
] as const satisfies readonly { value: Visibility | ''; label: string }[];

export default function VideosScreen() {
  const fetchPage = useCallback((cursor?: string) => api.adminListContent(cursor), []);
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);
  const topics = useTopicChoices();
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<TopicSlug | 'none' | ''>('');
  const [visibility, setVisibility] = useState<Visibility | ''>('');
  /** Videos that just got their topic stay in the "No topic yet" list, so that a slip can be corrected. */
  const [justSet, setJustSet] = useState<readonly string[]>([]);
  const [deleting, setDeleting] = useState<Content | null>(null);
  useReloadOnFocus(reload);

  const shown = items.filter(
    (v) =>
      (!topic || (topic === 'none' ? !v.topic || justSet.includes(v.id) : v.topic === topic)) &&
      (!visibility || v.visibility === visibility) &&
      matches(search, v.title, v.caption),
  );
  const narrowed = Boolean(search.trim() || topic || visibility);
  const without = items.filter((v) => !v.topic).length;

  return (
    <CmsPage title="Videos" action={<LinkButton href="/admin/videos/new" label="Add video" compact />}>
      <PanelGroup>
        <YouTubeConnectionPanel />
        <YouTubeFeed onChecked={() => void reload(true)} />
      </PanelGroup>
      <Columns>
        <Column wide>
          <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} inputMode="search" />
        </Column>
        <Column>
          <Select<TopicSlug | 'none' | ''>
            label="Topic"
            options={[{ value: '', label: 'All topics' }, { value: 'none', label: 'No topic yet' }, ...topics.options]}
            value={topic}
            onChange={(next) => {
              setTopic(next);
              setJustSet([]);
            }}
          />
        </Column>
        <Column>
          <Select label="Shown to" options={SHOWN_OPTIONS} value={visibility} onChange={setVisibility} />
        </Column>
      </Columns>
      {status === 'ready' && without > 0 && (
        <Notice>
          {plural(without, 'video')} {hasMore ? 'in this part of the list ' : ''}
          {without === 1 ? 'has' : 'have'} no topic yet, so topic pages do not show {without === 1 ? 'it' : 'them'}. Choose
          the topic in the list: it is saved straight away.
        </Notice>
      )}
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Videos could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && shown.length === 0 && (
        <StateBlock
          title={narrowed ? 'No videos match' : 'No videos yet'}
          message={narrowed ? 'Try fewer filters or other words.' : 'Add a video to get started.'}
        />
      )}
      {status === 'ready' && shown.length > 0 && (
        <View>
          {shown.map((content) => (
            <Row
              key={content.id}
              content={content}
              topics={topics.options}
              onChange={(updated) => {
                if (updated.topic !== content.topic) setJustSet((all) => [...all, updated.id]);
                setItems((list) => list.map((c) => (c.id === updated.id ? updated : c)));
              }}
              onDelete={() => setDeleting(content)}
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
        title="Delete this video?"
        message={(item) =>
          `"${item.title}" will be removed with its comments, likes and any uploaded file. This cannot be undone.`
        }
        onDelete={async (item) => {
          await api.adminDeleteContent(item.id);
          setItems((list) => list.filter((c) => c.id !== item.id));
        }}
        onClose={() => setDeleting(null)}
      />
    </CmsPage>
  );
}

function Row({
  content,
  topics,
  onChange,
  onDelete,
}: {
  content: Content;
  topics: readonly { value: TopicSlug; label: string }[];
  onChange: (content: Content) => void;
  onDelete: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPublic = content.visibility === 'public';
  const missing = missingForPublic(content);

  const [saved, setSaved] = useState(false);

  async function run(change: () => Promise<Content>, done?: () => void) {
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      onChange(await change());
      done?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.row}>
      <View style={styles.rowMain}>
        <View style={styles.thumbnail}>
          <Thumbnail content={content} />
        </View>
        <View style={styles.rowText}>
          <AppText variant="headlineSmall" level={2} numberOfLines={2}>
            {content.title}
          </AppText>
          <AppText variant="meta">
            {content.source === 'youtube' ? 'YouTube' : 'Uploaded'} · {formatDate(content.createdAt)}
          </AppText>
          <View style={styles.counts}>
            <AppText variant="meta" style={styles.shrink}>
              {plural(content.likeCount, 'like')} · {plural(content.shareCount, 'share')} ·{' '}
              {plural(content.commentCount, 'comment')}
            </AppText>
            <Views count={content.viewCount} />
          </View>
          <ItemTags isSample={content.isSample} />
          {!hasTranscript(content.transcript) && (
            <AppText variant="label" color={Colors.destructiveStrong}>
              Needs transcript
            </AppText>
          )}
        </View>
        <View style={styles.topic}>
          <Select<TopicSlug | ''>
            label={`Topic of ${content.title}`}
            hideLabel
            options={[{ value: '', label: 'No topic yet' }, ...topics]}
            value={content.topic ?? ''}
            disabled={busy}
            onChange={(topic) =>
              void run(
                () => api.adminUpdateContent(content.id, { topic: topic || null }),
                () => setSaved(true),
              )
            }
          />
          <View aria-live="polite">{saved && <AppText variant="meta">Topic saved</AppText>}</View>
        </View>
        <View style={styles.rowActions}>
          <VisibilitySwitch
            isPublic={isPublic}
            label={`Public: ${content.title}`}
            disabled={busy || (!isPublic && missing.length > 0)}
            onChange={(next) => void run(() => api.adminSetVisibility(content.id, next ? 'public' : 'private'))}
          />
          <LinkButton
            href={{ pathname: '/admin/videos/[id]', params: { id: content.id } }}
            label="Edit"
            variant="secondary"
            compact
            aria-label={`Edit ${content.title}`}
          />
          <Button label="Delete" variant="ghost" compact aria-label={`Delete ${content.title}`} onPress={onDelete} />
        </View>
      </View>
      {!isPublic && missing.length > 0 && (
        <AppText variant="small">Add {listText(missing)} before this can be made public.</AppText>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  topic: { flexGrow: 0, flexShrink: 1, flexBasis: 170, gap: 2 },
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 12, gap: Spacing.sm },
  rowMain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  thumbnail: { width: 112 },
  rowText: { flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: 2 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.sm },
  shrink: { flexShrink: 1 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
