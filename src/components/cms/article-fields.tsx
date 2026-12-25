import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Thumbnail } from '@/components/thumbnail';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { api } from '@/lib/api';
import type { ArticleKind, LearnLevel, TopicSlug, Writer } from '@/lib/types';

import { MAX_SOURCES, sourceProblems, USES, type ArticleField, type ArticleForm, type SourceForm } from './article-rules';
import { Column, Columns, ItemTags, Tag, Toggle } from './bits';
import { BodyEditor } from './body-editor';
import { ChosenActions, ChosenRow } from './chosen-list';
import { formatDateTime, moved } from './formats';
import { groupName, KIND_NAMES, LEVELS } from './labels';
import { Section } from './page';
import { PickDialog, useWhole } from './pick-dialog';
import { PictureFields } from './picture-fields';
import { SearchEngineFields } from './search-engine-fields';
import { Select } from './select';
import { useAdminData } from './use-admin-data';
import type { ArticleControl } from './use-article-form';
import { useTopicChoices } from './use-topic-choices';

const KINDS = (Object.keys(KIND_NAMES) as ArticleKind[]).map((value) => ({ value, label: KIND_NAMES[value] }));

const listVideos = (cursor?: string) => api.adminListContent(cursor);
const listTerms = () => api.listTerms();
const listFigures = () => api.adminListFigures();
const listWriters = () => api.adminListWriters();

interface PartProps {
  form: ArticleForm;
  error?: string;
  disabled: boolean;
  onChange: (change: Partial<ArticleForm>) => void;
}

export function TopicSelect({ form, error, disabled, onChange }: PartProps) {
  const topics = useTopicChoices();
  return (
    <Select<TopicSlug | ''>
      label={form.kind === 'opinion' ? 'Topic (optional)' : 'Topic'}
      options={[{ value: '', label: 'Choose a topic' }, ...topics.options]}
      value={form.topic ?? ''}
      error={error}
      disabled={disabled}
      onChange={(topic) => onChange({ topic: topic || null })}
    />
  );
}

export function LevelSelect({ form, error, disabled, onChange }: PartProps) {
  return (
    <Select<LearnLevel | ''>
      label="Level"
      options={[{ value: '', label: 'Choose a level' }, ...LEVELS]}
      value={form.level ?? ''}
      error={error}
      disabled={disabled}
      onChange={(level) => onChange({ level: level || null })}
    />
  );
}

/** Everything that can be filled in about an article. */
export function ArticleFields({
  control,
  errors,
  disabled,
  placed,
}: {
  control: ArticleControl;
  errors: Partial<Record<ArticleField, string>>;
  disabled: boolean;
  /** The topic and the level are chosen elsewhere on the page. */
  placed?: boolean;
}) {
  const { form, set, picks, video, terms, figures, writer } = control;
  const writers = useAdminData(listWriters, { onFocus: true });
  const [picking, setPicking] = useState<'video' | 'terms' | 'figures' | null>(null);
  const uses = USES[form.kind];
  // Links that a kind does not ask for stay visible when an article already has them.
  const showTerms = uses.extras || terms.length > 0;
  const showFigures = uses.extras || figures.length > 0;
  const allTerms = useWhole(listTerms);
  const allFigures = useWhole(listFigures);
  const writerOptions = [
    { value: '', label: 'No writer' },
    ...(writers.data ?? (writer ? [writer] : [])).map((w: Writer) => ({ value: w.id, label: w.name })),
  ];

  return (
    <>
      <View style={styles.block}>
        <View style={styles.labelled}>
          <AppText variant="label">Kind of article</AppText>
          <Choice label="Kind of article" options={KINDS} value={form.kind} disabled={disabled} onChange={(next) => set({ kind: next })} />
          <AppText variant="small">{uses.about}</AppText>
        </View>
        <Columns>
          {!placed && (
            <Column>
              <TopicSelect form={form} error={errors.topic} disabled={disabled} onChange={set} />
            </Column>
          )}
          {!placed && uses.level && (
            <Column>
              <LevelSelect form={form} error={errors.level} disabled={disabled} onChange={set} />
            </Column>
          )}
          <Column>
            <Select
              label="Writer"
              options={writerOptions}
              value={form.writerId ?? ''}
              error={writers.error ? 'The writers could not be loaded.' : null}
              disabled={disabled}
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
          editable={!disabled}
          error={errors.title}
        />
        <Field
          label="Summary"
          hint={`One or two sentences, shown under the title and in lists. ${form.summary.length} of 500 characters.`}
          value={form.summary}
          onChangeText={(summary) => set({ summary })}
          maxLength={500}
          lines={3}
          editable={!disabled}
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
            editable={!disabled}
            onChangeText={(text) => set({ keyPoints: form.keyPoints.map((p, at) => (at === i ? text : p)) })}
          />
        ))}
      </Section>

      <Section title="Text">
        <BodyEditor value={form.body} onChange={(body) => set({ body })} error={errors.body} disabled={disabled} />
      </Section>

      <Section
        title="Sources"
        intro="Shown under the text, and for news also below the title. Add a link to the original story where there is one."
        action={
          <Button
            label="Add a source"
            variant="secondary"
            compact
            disabled={disabled || form.sources.length >= MAX_SOURCES}
            onPress={() => set({ sources: [...form.sources, { name: '', url: '' }] })}
          />
        }>
        {errors.sources && <Notice tone="error">{errors.sources}</Notice>}
        {form.sources.length === 0 && !errors.sources && (
          <AppText variant="small">{form.kind === 'news' ? 'No sources yet. News needs at least one.' : 'No sources yet.'}</AppText>
        )}
        {form.sources.map((source, i) => {
          const wrong = errors.sources ? sourceProblems(source) : {};
          const change = (part: Partial<SourceForm>) =>
            set({ sources: form.sources.map((s, at) => (at === i ? { ...s, ...part } : s)) });
          return (
            <View key={i} role="group" aria-label={`Source ${i + 1}`} style={styles.source}>
              <Columns>
                <Column>
                  <Field
                    label={`Source ${i + 1}: name`}
                    placeholder="Such as Addis Fortune"
                    value={source.name}
                    maxLength={100}
                    editable={!disabled}
                    error={wrong.name}
                    onChangeText={(name) => change({ name })}
                  />
                </Column>
                <Column wide>
                  <Field
                    label={`Source ${i + 1}: link (optional)`}
                    placeholder="https://"
                    value={source.url}
                    maxLength={2000}
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!disabled}
                    error={wrong.url}
                    onChangeText={(url) => change({ url })}
                  />
                </Column>
              </Columns>
              <Button
                label="Remove"
                variant="ghost"
                compact
                aria-label={`Remove source ${i + 1}${source.name ? `: ${source.name}` : ''}`}
                disabled={disabled}
                onPress={() => set({ sources: form.sources.filter((_, at) => at !== i) })}
              />
            </View>
          );
        })}
      </Section>

      <Section title="Picture">
        <PictureFields value={form} topic={form.topic} error={errors.imageUrl} disabled={disabled} onChange={set} />
      </Section>

      <Section
        title="Linked video"
        intro="Shown at the top of the article, so people can watch or read."
        action={
          <Button
            label={video ? 'Change video' : 'Choose a video'}
            variant="secondary"
            compact
            disabled={disabled}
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
            actions={<Button label="Remove" variant="ghost" compact aria-label="Remove the video" disabled={disabled} onPress={() => picks.onVideo(null)} />}
          />
        ) : (
          <AppText variant="small">No video chosen.</AppText>
        )}
      </Section>

      {showTerms && (
        <Section
          title="Words to know"
          intro="Words from the word list, explained beside the article."
          action={<Button label="Choose words" variant="secondary" compact disabled={disabled} onPress={() => setPicking('terms')} />}>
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
                  disabled={disabled}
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
          action={<Button label="Choose figures" variant="secondary" compact disabled={disabled} onPress={() => setPicking('figures')} />}>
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
                  disabled={disabled}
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
          disabled={disabled}
          onChange={(isSample) => set({ isSample })}
        />
      </Section>

      <SearchEngineFields form={form} disabled={disabled} onChange={set} />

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
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.md },
  labelled: { gap: 6 },
  source: { gap: Spacing.xs, alignItems: 'stretch' },
});
