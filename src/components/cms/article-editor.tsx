import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listText } from '@/components/publishing';
import { Thumbnail } from '@/components/thumbnail';
import { Button, LinkButton } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { api } from '@/lib/api';
import type { Article, ArticleKind, Content, Figure, LearnLevel, Term, TopicSlug, Visibility, Writer } from '@/lib/types';

import { missingNames, problems, toForm, toInput, USES, type ArticleForm } from './article-rules';
import { Column, Columns, ItemTags, Saved, Tag, Toggle } from './bits';
import { BodyEditor } from './body-editor';
import { ChosenActions, ChosenRow } from './chosen-list';
import { DeleteDialog } from './delete-dialog';
import { formatDateTime, moved } from './formats';
import { groupName, KIND_NAMES, LEVELS } from './labels';
import { CmsPage, Section } from './page';
import { PickDialog, useWhole } from './pick-dialog';
import { PictureFields } from './picture-fields';
import { Select } from './select';
import { useAdminData } from './use-admin-data';
import { useTopicChoices } from './use-topic-choices';
import { useUnsavedGuard } from './use-unsaved-guard';

const KINDS = (Object.keys(KIND_NAMES) as ArticleKind[]).map((value) => ({ value, label: KIND_NAMES[value] }));

const listVideos = (cursor?: string) => api.adminListContent(cursor);
const listTerms = () => api.listTerms();
const listFigures = () => api.adminListFigures();
const listWriters = () => api.adminListWriters();

/** Writes a new article, or edits `article`. `justSaved` is true right after a new one got its own address. */
export function ArticleEditor({ article, kind, justSaved }: { article?: Article; kind?: ArticleKind; justSaved?: boolean }) {
  const router = useRouter();
  const topics = useTopicChoices();
  const writers = useAdminData(listWriters, { onFocus: true });
  const [current, setCurrent] = useState<Article | null>(article ?? null);
  const [base, setBase] = useState(() => toForm(article ?? null, kind));
  const [form, setForm] = useState(base);
  const [video, setVideo] = useState<Content | null>(article?.video ?? null);
  const [terms, setTerms] = useState<Term[]>(article?.terms ?? []);
  const [figures, setFigures] = useState<Figure[]>(article?.figures ?? []);
  const [picking, setPicking] = useState<'video' | 'terms' | 'figures' | null>(null);
  const [tried, setTried] = useState<Visibility | null>(null);
  const [saving, setSaving] = useState<Visibility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(justSaved ? 'Saved.' : null);
  const [deleting, setDeleting] = useState<Article | null>(null);
  const busy = useRef(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const guard = useUnsavedGuard(dirty && saving === null);

  const isPublic = current?.visibility === 'public';
  const uses = USES[form.kind];
  const errors = tried ? problems(form, tried) : {};
  const missing = missingNames(problems(form, 'public'));
  const off = saving !== null;

  function set(change: Partial<ArticleForm>) {
    setForm((f) => ({ ...f, ...change }));
    setSaved(null);
    setError(null);
  }

  async function save(visibility: Visibility) {
    if (busy.current) return;
    setTried(visibility);
    setError(null);
    setSaved(null);
    const found = missingNames(problems(form, visibility));
    if (found.length) {
      const action = visibility === 'private' ? 'save' : isPublic ? 'save a public article' : 'publish';
      return setError(`Before you can ${action}, check or add ${listText(found)}. Each one is marked in red above.`);
    }
    busy.current = true;
    setSaving(visibility);
    try {
      const input = toInput(form, visibility);
      if (!current) {
        const created = await api.adminCreateArticle(input);
        guard.release();
        router.replace({ pathname: '/admin/articles/[id]', params: { id: created.id, saved: '1' } });
        return;
      }
      const wasPublic = isPublic;
      const updated = await api.adminUpdateArticle(current.id, input);
      setCurrent(updated);
      const next = toForm(updated);
      setBase(next);
      setForm(next);
      setTried(null);
      setSaved(
        visibility === 'public'
          ? wasPublic
            ? 'Saved. Visitors see the changes now.'
            : 'Published. Everyone can read it now.'
          : wasPublic
            ? 'Saved and private. Visitors can no longer see it.'
            : 'Saved. Only admins can see it.',
      );
    } catch (e) {
      setError(errorMessage(e));
    }
    busy.current = false;
    setSaving(null);
  }

  const picks = {
    onVideo: (item: Content | null) => {
      setVideo(item);
      set({ videoId: item?.id ?? null });
    },
    onTerms: (list: Term[]) => {
      setTerms(list);
      set({ termIds: list.map((t) => t.id) });
    },
    onFigures: (list: Figure[]) => {
      setFigures(list);
      set({ figureIds: list.map((f) => f.id) });
    },
  };
  // Links that a kind does not ask for stay visible when an article already has them.
  const showTerms = uses.extras || terms.length > 0;
  const showFigures = uses.extras || figures.length > 0;
  const allTerms = useWhole(listTerms);
  const allFigures = useWhole(listFigures);
  const writerOptions = [
    { value: '', label: 'No writer' },
    ...(writers.data ?? (current?.writer ? [current.writer] : [])).map((w: Writer) => ({ value: w.id, label: w.name })),
  ];

  const status = current
    ? isPublic
      ? `Public since ${formatDate(current.publishedAt ?? current.createdAt)}`
      : 'Private: only admins can see it'
    : 'New: not saved yet';

  return (
    <CmsPage
      title={current ? 'Edit article' : 'Write an article'}
      action={
        current && (
          <View style={styles.buttons}>
            {isPublic && (
              <LinkButton href={`/article/${current.id}` as Href} label="See it on the site" variant="secondary" compact />
            )}
            <Button label="Delete" variant="ghost" compact disabled={off} onPress={() => setDeleting(current)} />
          </View>
        )
      }
      footer={
        <>
          {error && <Notice tone="error">{error}</Notice>}
          <Saved>{saved}</Saved>
          <View style={styles.footer}>
            <View style={styles.status}>
              <AppText variant="label">{status}</AppText>
              <AppText variant="small">
                {dirty
                  ? 'You have changes that are not saved.'
                  : !isPublic && missing.length > 0
                    ? `To publish, add ${listText(missing)}.`
                    : current
                      ? 'All changes are saved.'
                      : ''}
              </AppText>
            </View>
            <View style={styles.buttons}>
              <Button
                label={isPublic ? 'Make private' : 'Save as private'}
                variant="secondary"
                loading={saving === 'private'}
                disabled={off || (current !== null && !isPublic && !dirty)}
                onPress={() => void save('private')}
              />
              <Button
                label={isPublic ? 'Save changes' : 'Publish'}
                loading={saving === 'public'}
                disabled={off || (isPublic && !dirty)}
                onPress={() => void save('public')}
              />
            </View>
          </View>
        </>
      }>
      <View style={styles.block}>
        <View style={styles.labelled}>
          <AppText variant="label">Kind of article</AppText>
          <Choice label="Kind of article" options={KINDS} value={form.kind} disabled={off} onChange={(next) => set({ kind: next })} />
          <AppText variant="small">{uses.about}</AppText>
        </View>
        <Columns>
          <Column>
            <Select<TopicSlug | ''>
              label={form.kind === 'opinion' ? 'Topic (optional)' : 'Topic'}
              options={[{ value: '', label: 'Choose a topic' }, ...topics.options]}
              value={form.topic ?? ''}
              error={errors.topic}
              disabled={off}
              onChange={(topic) => set({ topic: topic || null })}
            />
          </Column>
          {uses.level && (
            <Column>
              <Select<LearnLevel | ''>
                label="Level"
                options={[{ value: '', label: 'Choose a level' }, ...LEVELS]}
                value={form.level ?? ''}
                error={errors.level}
                disabled={off}
                onChange={(level) => set({ level: level || null })}
              />
            </Column>
          )}
          <Column>
            <Select
              label="Writer"
              options={writerOptions}
              value={form.writerId ?? ''}
              error={writers.error ? 'The writers could not be loaded.' : null}
              disabled={off}
              onChange={(id) => set({ writerId: id || null })}
            />
          </Column>
        </Columns>
      </View>

      <Section title="Headline and short version">
        <Field
          label="Title"
          value={form.title}
          onChangeText={(title) => set({ title })}
          maxLength={200}
          editable={!off}
          error={errors.title}
        />
        <Field
          label="Summary"
          hint={`One or two sentences, shown under the title and in lists. ${form.summary.length} of 500 characters.`}
          value={form.summary}
          onChangeText={(summary) => set({ summary })}
          maxLength={500}
          lines={3}
          editable={!off}
          error={errors.summary}
        />
        <View style={styles.labelled}>
          <AppText variant="label">The short version (optional)</AppText>
          <AppText variant="small">Up to three points for people in a hurry.</AppText>
        </View>
        {form.keyPoints.map((point, i) => (
          <Field
            key={i}
            label={`Point ${i + 1}`}
            value={point}
            maxLength={300}
            editable={!off}
            onChangeText={(text) => set({ keyPoints: form.keyPoints.map((p, at) => (at === i ? text : p)) })}
          />
        ))}
      </Section>

      <Section title="Text">
        <BodyEditor value={form.body} onChange={(body) => set({ body })} error={errors.body} disabled={off} />
      </Section>

      <Section title="Picture">
        <PictureFields value={form} topic={form.topic} error={errors.imageUrl} disabled={off} onChange={set} />
      </Section>

      <Section
        title="Linked video"
        intro="Shown at the top of the article, so people can watch or read."
        action={
          <Button
            label={video ? 'Change video' : 'Choose a video'}
            variant="secondary"
            compact
            disabled={off}
            onPress={() => setPicking('video')}
          />
        }>
        {video ? (
          <ChosenRow
            title={video.title}
            note={formatDate(video.createdAt)}
            picture={<Thumbnail content={video} />}
            tags={<ItemTags visibility={video.visibility} isSample={video.isSample} />}
            warning={video.visibility === 'private' ? 'This video is private, so visitors will not see it.' : null}
            actions={<Button label="Remove" variant="ghost" compact aria-label="Remove the video" disabled={off} onPress={() => picks.onVideo(null)} />}
          />
        ) : (
          <AppText variant="small">No video chosen.</AppText>
        )}
      </Section>

      {showTerms && (
        <Section
          title="Words to know"
          intro="Words from the word list, explained beside the article."
          action={<Button label="Choose words" variant="secondary" compact disabled={off} onPress={() => setPicking('terms')} />}>
          {terms.length === 0 && <AppText variant="small">No words chosen. New words are added under Learn.</AppText>}
          {terms.map((term, i) => (
            <ChosenRow
              key={term.id}
              title={term.term}
              note={term.meaning}
              actions={
                <ChosenActions
                  name={term.term}
                  index={i}
                  count={terms.length}
                  disabled={off}
                  onMove={(from, to) => picks.onTerms(moved(terms, from, to))}
                  onRemove={() => picks.onTerms(terms.filter((t) => t.id !== term.id))}
                />
              }
            />
          ))}
        </Section>
      )}

      {showFigures && (
        <Section
          title="The numbers"
          intro="Market figures shown with their newest value."
          action={<Button label="Choose figures" variant="secondary" compact disabled={off} onPress={() => setPicking('figures')} />}>
          {figures.length === 0 && <AppText variant="small">No figures chosen.</AppText>}
          {figures.map((figure, i) => (
            <ChosenRow
              key={figure.id}
              title={figure.name}
              note={`${groupName(figure.group)}${figure.asOf ? ` · updated ${formatDateTime(figure.asOf)}` : ' · no value yet'}`}
              warning={figure.visible ? null : 'This figure is hidden, so visitors will not see it.'}
              actions={
                <ChosenActions
                  name={figure.name}
                  index={i}
                  count={figures.length}
                  disabled={off}
                  onMove={(from, to) => picks.onFigures(moved(figures, from, to))}
                  onRemove={() => picks.onFigures(figures.filter((f) => f.id !== figure.id))}
                />
              }
            />
          ))}
        </Section>
      )}

      <Section title="Sample content">
        <Toggle
          label="This is a sample"
          hint="Shows a Sample label to visitors. Delete all samples on the Overview page removes it."
          value={form.isSample}
          disabled={off}
          onChange={(isSample) => set({ isSample })}
        />
      </Section>

      <PickDialog
        open={picking === 'video'}
        title="Choose a video"
        load={listVideos}
        chosen={video ? [video.id] : []}
        row={(item) => ({
          title: item.title,
          note: formatDate(item.createdAt),
          picture: <Thumbnail content={item} />,
          tags: <ItemTags visibility={item.visibility} isSample={item.isSample} />,
        })}
        onPick={picks.onVideo}
        onClose={() => setPicking(null)}
      />
      <PickDialog
        open={picking === 'terms'}
        title="Choose words to know"
        load={allTerms}
        chosen={form.termIds}
        max={20}
        row={(item) => ({ title: item.term, note: item.meaning })}
        onPick={(item) => picks.onTerms([...terms, item])}
        onRemove={(item) => picks.onTerms(terms.filter((t) => t.id !== item.id))}
        onClose={() => setPicking(null)}
      />
      <PickDialog
        open={picking === 'figures'}
        title="Choose figures"
        load={allFigures}
        chosen={form.figureIds}
        max={10}
        row={(item) => ({
          title: item.name,
          note: `${groupName(item.group)} · ${item.source}`,
          tags: item.visible ? undefined : <Tag tone="warning">Hidden</Tag>,
        })}
        onPick={(item) => picks.onFigures([...figures, item])}
        onRemove={(item) => picks.onFigures(figures.filter((f) => f.id !== item.id))}
        onClose={() => setPicking(null)}
      />
      <DeleteDialog
        item={deleting}
        title="Delete this article?"
        message={(item) => `"${item.title}" will be removed with its comments and likes. This cannot be undone.`}
        onDelete={async (item) => {
          await api.adminDeleteArticle(item.id);
          guard.release();
          router.dismissTo('/admin/articles');
        }}
        onClose={() => setDeleting(null)}
      />
      {guard.dialog}
    </CmsPage>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.md },
  labelled: { gap: 6 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: Spacing.sm },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  status: { flexShrink: 1, borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingLeft: 12 },
});
