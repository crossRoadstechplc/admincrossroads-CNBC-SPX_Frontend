import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Picture, Thumbnail } from '@/components/thumbnail';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { api } from '@/lib/api';
import type { ArticleSummary, Content, Homepage, HomepageSettings } from '@/lib/types';

import { ItemTags, MoveButtons, Saved, Toggle } from './bits';
import { ChosenActions, ChosenRow } from './chosen-list';
import { formatDateTime, moved } from './formats';
import { homeProblems, toHomeForm, toSettings, type HomeForm } from './home-rules';
import { HomepagePreview } from './homepage-preview';
import { BLOCKS, KIND_NAMES } from './labels';
import { CmsPage, Section } from './page';
import { PickDialog, type PickRow } from './pick-dialog';
import { describeFound, StageFields } from './stage-fields';
import { useLookup, type Found } from './use-lookup';
import { useUnsavedGuard } from './use-unsaved-guard';

export interface HomepageState {
  draft: HomepageSettings;
  published: HomepageSettings;
  publishedAt: string | null;
}

const NEXT = 3;
const FIVE = 5;
const publicVideos = (cursor?: string) => api.listPublicContent(cursor);
const publicArticles = (cursor?: string) => api.listArticles({}, cursor);
const same = (a: HomeForm, b: HomeForm) => JSON.stringify(a) === JSON.stringify(b);

const videoRow = (item: Content): PickRow => ({
  title: item.title,
  note: formatDate(item.publishedAt ?? item.createdAt),
  picture: <Thumbnail content={item} />,
  tags: item.isSample ? <ItemTags isSample /> : undefined,
});
const articleRow = (item: ArticleSummary): PickRow => ({
  title: item.title,
  note: `${KIND_NAMES[item.kind]} · ${formatDate(item.publishedAt ?? item.createdAt)}`,
  picture: <Picture imageUrl={item.imageUrl} youtubeId={item.youtubeId} topic={item.topic} />,
  tags: item.isSample ? <ItemTags isSample /> : undefined,
});
const itemOf = <T,>(found: Found<T>): T | null => (found && found !== 'error' ? found : null);

/** Chooses what the homepage shows. Works on a draft, which visitors see only once it is published. */
export function HomepageEditor({ initial }: { initial: HomepageState }) {
  const [server, setServer] = useState(initial);
  const [form, setForm] = useState(() => toHomeForm(initial.draft));
  const [picking, setPicking] = useState<'stage' | 'next' | 'five' | 'top' | null>(null);
  const [tried, setTried] = useState(false);
  const [working, setWorking] = useState<'save' | 'preview' | 'publish' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Homepage | null>(null);
  const busy = useRef(false);

  const getVideo = useCallback((id: string) => api.adminGetContent(id), []);
  const getArticle = useCallback(async (id: string): Promise<ArticleSummary | null> => api.adminGetArticle(id), []);
  const videos = useLookup<Content>([form.videoId, ...form.nextVideoIds], getVideo);
  const articles = useLookup<ArticleSummary>([form.topStoryId, ...form.five.map((f) => f.articleId)], getArticle);

  const dirty = !same(form, toHomeForm(server.draft));
  const differs = !same(form, toHomeForm(server.published));
  const guard = useUnsavedGuard(dirty, 'Your changes to the homepage have not been saved.');
  const errors = homeProblems(form);
  const off = working !== null;

  function set(change: Partial<HomeForm>) {
    setForm((f) => ({ ...f, ...change }));
    setMessage(null);
    setError(null);
  }

  /** Runs one action at a time. All of them work on the saved draft, so changes are saved first. */
  async function run(kind: 'save' | 'preview' | 'publish', then?: () => Promise<void>) {
    if (busy.current) return;
    setTried(true);
    setError(null);
    setMessage(null);
    if (errors.start || errors.end) {
      setConfirming(false);
      return setError('Correct the start or end time of the stage video first.');
    }
    busy.current = true;
    setWorking(kind);
    try {
      if (dirty) {
        const draft = toSettings(form);
        await api.adminSaveHomepageDraft(draft);
        setServer((s) => ({ ...s, draft }));
        setForm(toHomeForm(draft));
      }
      await then?.();
      if (kind === 'save') setMessage('Draft saved. Visitors do not see it until you publish.');
    } catch (e) {
      setError(errorMessage(e));
    }
    busy.current = false;
    setWorking(null);
    setConfirming(false);
  }

  const openPreview = () => run('preview', async () => setPreview(await api.adminPreviewHomepage()));
  const publish = () =>
    run('publish', async () => {
      await api.adminPublishHomepage();
      setServer(await api.adminGetHomepage());
      setMessage('Published. Visitors see the new homepage now.');
    });

  const topStory = articles.find(form.topStoryId ?? '');
  const topItem = itemOf(topStory);
  const setFive = (five: HomeForm['five']) => set({ five });
  return (
    <CmsPage
      title="Homepage"
      intro="Choose what visitors see first. Anything you leave empty is filled with the newest public items."
      footer={
        <>
          {error && <Notice tone="error">{error}</Notice>}
          <Saved>{message}</Saved>
          <View style={styles.footer}>
            <View style={styles.status}>
              <AppText variant="label">
                {differs ? 'Your draft is different from the published homepage' : 'The published homepage is up to date'}
              </AppText>
              <AppText variant="small">
                {dirty ? 'You have changes that are not saved. ' : ''}
                {server.publishedAt ? `Last published ${formatDateTime(server.publishedAt)}.` : 'Not published yet.'}
              </AppText>
            </View>
            <View style={styles.buttons}>
              <Button label="Save draft" variant="secondary" loading={working === 'save'} disabled={off || !dirty} onPress={() => void run('save')} />
              <Button label="Preview" variant="secondary" loading={working === 'preview'} disabled={off} onPress={() => void openPreview()} />
              <Button label="Publish" disabled={off || !differs} onPress={() => setConfirming(true)} />
            </View>
          </View>
        </>
      }>
      <Section title="Stage" intro="The large video at the top. It repeats without sound.">
        <StageFields
          form={form}
          video={videos.find(form.videoId ?? '')}
          errors={tried ? errors : {}}
          disabled={off}
          onChange={set}
          onChoose={() => setPicking('stage')}
        />
      </Section>

      <Section
        title="Next videos"
        intro="Up to three, beside the stage."
        action={
          <Button label="Choose videos" variant="secondary" compact aria-label="Choose the next videos" disabled={off} onPress={() => setPicking('next')} />
        }>
        {form.nextVideoIds.length === 0 && <AppText variant="small">None chosen: the newest videos are shown.</AppText>}
        {form.nextVideoIds.map((id, i) => {
          const found = videos.find(id);
          const item = itemOf(found);
          const { title, warning } = describeFound(found, 'video');
          return (
            <ChosenRow
              key={id}
              title={title}
              picture={item && <Thumbnail content={item} />}
              tags={item && <ItemTags visibility={item.visibility} isSample={item.isSample} />}
              warning={id === form.videoId ? 'This is already the stage video, so it is left out here.' : warning}
              actions={
                <ChosenActions
                  name={title}
                  index={i}
                  count={form.nextVideoIds.length}
                  disabled={off}
                  onMove={(from, to) => set({ nextVideoIds: moved(form.nextVideoIds, from, to) })}
                  onRemove={() => set({ nextVideoIds: form.nextVideoIds.filter((v) => v !== id) })}
                />
              }
            />
          );
        })}
      </Section>

      <Section
        title="Today in five"
        intro="Up to five articles, each with one short sentence. An empty line shows the article’s title."
        action={
          <Button
            label="Choose articles"
            variant="secondary"
            compact
            aria-label="Choose articles for Today in five"
            disabled={off}
            onPress={() => setPicking('five')}
          />
        }>
        {form.five.length === 0 && <AppText variant="small">None chosen: this part is not shown.</AppText>}
        {form.five.map(({ articleId, line }, i) => {
          const found = articles.find(articleId);
          const item = itemOf(found);
          const { title, warning } = describeFound(found, 'article');
          return (
            <ChosenRow
              key={articleId}
              title={`${i + 1}. ${title}`}
              tags={item && <ItemTags visibility={item.visibility} isSample={item.isSample} />}
              warning={warning && item ? 'This article is private, so its line is not shown.' : warning}
              actions={
                <ChosenActions
                  name={title}
                  index={i}
                  count={form.five.length}
                  disabled={off}
                  onMove={(from, to) => setFive(moved(form.five, from, to))}
                  onRemove={() => setFive(form.five.filter((f) => f.articleId !== articleId))}
                />
              }>
              <Field
                label={`Line ${i + 1}`}
                placeholder={item?.title}
                value={line}
                maxLength={200}
                editable={!off}
                onChangeText={(text) => setFive(form.five.map((f) => (f.articleId === articleId ? { ...f, line: text } : f)))}
              />
            </ChosenRow>
          );
        })}
      </Section>

      <Section
        title="Top story"
        action={
          <Button
            label={form.topStoryId ? 'Change story' : 'Choose a story'}
            variant="secondary"
            compact
            disabled={off}
            onPress={() => setPicking('top')}
          />
        }>
        {form.topStoryId ? (
          <ChosenRow
            title={describeFound(topStory, 'article').title}
            note={topItem ? KIND_NAMES[topItem.kind] : undefined}
            picture={topItem && <Picture imageUrl={topItem.imageUrl} youtubeId={topItem.youtubeId} topic={topItem.topic} />}
            tags={topItem && <ItemTags visibility={topItem.visibility} isSample={topItem.isSample} />}
            warning={describeFound(topStory, 'article').warning}
            actions={
              <Button label="Remove" variant="ghost" compact aria-label="Remove the top story" disabled={off} onPress={() => set({ topStoryId: null })} />
            }
          />
        ) : (
          <AppText variant="small">None chosen: the newest news article is shown.</AppText>
        )}
      </Section>

      <Section title="Parts of the page" intro="Switch parts on or off and put them in order. The stage always comes first.">
        <View>
          {form.blocks.map(({ block, visible }, i) => (
            <View key={block} style={styles.block}>
              <View style={styles.blockText}>
                <AppText variant="headlineSmall" color={visible ? undefined : Colors.muted}>
                  {BLOCKS[block].name}
                </AppText>
                <AppText variant="small">{BLOCKS[block].about}</AppText>
              </View>
              <View style={styles.blockActions}>
                <Toggle
                  label={visible ? 'Shown' : 'Hidden'}
                  name={BLOCKS[block].name}
                  value={visible}
                  disabled={off}
                  onChange={(on) => set({ blocks: form.blocks.map((b) => (b.block === block ? { ...b, visible: on } : b)) })}
                />
                {block === 'stage' ? (
                  <AppText variant="small" style={styles.first}>
                    Always first
                  </AppText>
                ) : (
                  <MoveButtons
                    name={BLOCKS[block].name}
                    index={i}
                    count={form.blocks.length}
                    first={1}
                    disabled={off}
                    onMove={(from, to) => set({ blocks: moved(form.blocks, from, to) })}
                  />
                )}
              </View>
            </View>
          ))}
        </View>
      </Section>

      <PickDialog
        open={picking === 'stage'}
        title="Choose the stage video"
        load={publicVideos}
        row={videoRow}
        chosen={form.videoId ? [form.videoId] : []}
        onPick={(item) => {
          videos.remember(item);
          // The words and times belong to the video they were written for.
          set({ videoId: item.id, headline: '', summary: '', start: '0:00', end: '' });
        }}
        onClose={() => setPicking(null)}
      />
      <PickDialog
        open={picking === 'next'}
        title="Choose the next videos"
        load={publicVideos}
        row={videoRow}
        chosen={form.nextVideoIds}
        max={NEXT}
        onPick={(item) => {
          videos.remember(item);
          set({ nextVideoIds: [...form.nextVideoIds, item.id] });
        }}
        onRemove={(item) => set({ nextVideoIds: form.nextVideoIds.filter((id) => id !== item.id) })}
        onClose={() => setPicking(null)}
      />
      <PickDialog
        open={picking === 'five'}
        title="Choose articles for Today in five"
        load={publicArticles}
        row={articleRow}
        chosen={form.five.map((f) => f.articleId)}
        max={FIVE}
        onPick={(item) => {
          articles.remember(item);
          setFive([...form.five, { articleId: item.id, line: '' }]);
        }}
        onRemove={(item) => setFive(form.five.filter((f) => f.articleId !== item.id))}
        onClose={() => setPicking(null)}
      />
      <PickDialog
        open={picking === 'top'}
        title="Choose the top story"
        load={publicArticles}
        row={articleRow}
        chosen={form.topStoryId ? [form.topStoryId] : []}
        onPick={(item) => {
          articles.remember(item);
          set({ topStoryId: item.id });
        }}
        onClose={() => setPicking(null)}
      />
      {preview && (
        <HomepagePreview
          homepage={preview}
          canPublish={differs}
          onClose={() => setPreview(null)}
          onPublish={() => {
            setPreview(null);
            setConfirming(true);
          }}
        />
      )}
      <Dialog
        open={confirming}
        title="Publish the homepage?"
        message="Visitors will see your draft straight away, in place of the homepage they see now."
        confirmLabel="Publish"
        busy={working === 'publish'}
        onConfirm={() => void publish()}
        onClose={() => setConfirming(false)}
      />
      {guard.dialog}
    </CmsPage>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  status: { flexShrink: 1, borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingLeft: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: Spacing.sm },
  block: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.md,
    rowGap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 10,
  },
  blockText: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 },
  blockActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.lg, minWidth: 220 },
  first: { width: 92, textAlign: 'right' },
});
