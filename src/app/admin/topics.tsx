import type { Metadata } from 'expo-router/server';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Saved, Tag, Toggle } from '@/components/cms/bits';
import { FormDialog } from '@/components/cms/form-dialog';
import { CmsPage } from '@/components/cms/page';
import { Select } from '@/components/cms/select';
import { useAdminData } from '@/components/cms/use-admin-data';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { Figure, Topic } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Topics | ${APP_NAME}`, robots: { index: false } };
}

const FIGURES = [0, 1, 2];

async function load() {
  const [topics, figures] = await Promise.all([api.adminListTopics(), api.adminListFigures()]);
  return { topics, figures };
}

export default function TopicsScreen() {
  const { data, error, retry, setData } = useAdminData(load, { onFocus: true });
  const [editing, setEditing] = useState<Topic | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function show(topic: Topic) {
    setData((d) => ({ ...d, topics: d.topics.map((t) => (t.slug === topic.slug ? topic : t)) }));
    setMessage(`${topic.name} saved.`);
  }

  return (
    <CmsPage title="Topics" intro="The six news sections, each with its own page.">
      <Saved>{message}</Saved>
      {error && !data && <StateBlock title="The topics could not be loaded" message={error} onRetry={retry} />}
      {!error && !data && <StateBlock loading />}
      {data && (
        <View>
          {data.topics.map((topic) => (
            <Row
              key={topic.slug}
              topic={topic}
              figures={topic.figureIds.map((id) => data.figures.find((f) => f.id === id)).filter((f) => f !== undefined)}
              onChange={show}
              onEdit={() => setEditing(topic)}
            />
          ))}
        </View>
      )}
      {editing && data && (
        <TopicForm topic={editing} figures={data.figures} onSaved={show} onClose={() => setEditing(null)} />
      )}
    </CmsPage>
  );
}

function Row({
  topic,
  figures,
  onChange,
  onEdit,
}: {
  topic: Topic;
  figures: Figure[];
  onChange: (topic: Topic) => void;
  onEdit: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(visible: boolean) {
    setBusy(true);
    setError(null);
    try {
      onChange(await api.adminUpdateTopic(topic.slug, { visible }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.text}>
          <AppText variant="headline" level={2}>
            {topic.name}
          </AppText>
          <AppText variant="small">{topic.intro || 'No introduction yet.'}</AppText>
          <View style={styles.figures}>
            {figures.length === 0 && <AppText variant="meta">No figures chosen</AppText>}
            {figures.map((f) => (
              <Tag key={f.id} tone={f.visible ? 'quiet' : 'warning'}>
                {f.visible ? f.name : `${f.name} (hidden)`}
              </Tag>
            ))}
          </View>
        </View>
        <Toggle
          label={topic.visible ? 'Shown' : 'Hidden'}
          name={topic.name}
          value={topic.visible}
          disabled={busy}
          onChange={(visible) => void toggle(visible)}
        />
        <Button label="Edit" variant="secondary" compact aria-label={`Edit ${topic.name}`} onPress={onEdit} />
      </View>
      {!topic.visible && (
        <AppText variant="small">Not in the menu or on the homepage, and its page is not found. Its articles stay public.</AppText>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </View>
  );
}

function TopicForm({
  topic,
  figures,
  onSaved,
  onClose,
}: {
  topic: Topic;
  figures: Figure[];
  onSaved: (topic: Topic) => void;
  onClose: () => void;
}) {
  const [initial] = useState({ name: topic.name, intro: topic.intro, figureIds: FIGURES.map((i) => topic.figureIds[i] ?? '') });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const twice = (i: number) => form.figureIds[i] !== '' && form.figureIds.indexOf(form.figureIds[i]) !== i;
  return (
    <FormDialog
      title={`Edit ${topic.name}`}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || FIGURES.some(twice)) return false;
        onSaved(
          await api.adminUpdateTopic(topic.slug, {
            name: form.name.trim(),
            intro: form.intro.trim(),
            figureIds: form.figureIds.filter(Boolean),
          }),
        );
        return true;
      }}>
      <Field label="Name" value={form.name} maxLength={60} error={tried ? nameError : null} onChangeText={(name) => setForm({ ...form, name })} />
      <Field
        label="Introduction"
        hint={`One sentence at the top of the page. ${form.intro.length} of 300 characters.`}
        value={form.intro}
        maxLength={300}
        lines={3}
        onChangeText={(intro) => setForm({ ...form, intro })}
      />
      {FIGURES.map((i) => (
        <Select
          key={i}
          label={`Figure ${i + 1}`}
          options={[
            { value: '', label: 'None' },
            ...figures.map((f) => ({ value: f.id, label: f.visible ? f.name : `${f.name} (hidden from visitors)` })),
          ]}
          value={form.figureIds[i]}
          error={twice(i) ? 'This figure is already chosen above.' : null}
          onChange={(id) => setForm({ ...form, figureIds: form.figureIds.map((old, at) => (at === i ? id : old)) })}
        />
      ))}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: Spacing.md, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.md },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: Spacing.xs },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
});
