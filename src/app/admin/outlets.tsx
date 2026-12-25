import type { Href } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Saved, Toggle } from '@/components/cms/bits';
import { DeleteDialog } from '@/components/cms/delete-dialog';
import { FormDialog } from '@/components/cms/form-dialog';
import { isWebAddress } from '@/components/cms/format-text';
import { formatDateTime } from '@/components/cms/formats';
import { NewsroomPanel } from '@/components/cms/newsroom-panel';
import { CmsPage } from '@/components/cms/page';
import { useAdminData } from '@/components/cms/use-admin-data';
import { TextLink } from '@/components/legal';
import { hiddenMeta } from '@/components/seo/meta';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { NewsOutlet } from '@/lib/types';

export function generateMetadata(): Metadata {
  return hiddenMeta('News outlets');
}

const load = () => api.adminListOutlets();

export default function OutletsScreen() {
  const { data, error, retry, refresh, setData } = useAdminData(load, { onFocus: true });
  const [editing, setEditing] = useState<NewsOutlet | 'new' | null>(null);
  const [deleting, setDeleting] = useState<NewsOutlet | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const put = (outlet: NewsOutlet) =>
    setData((list) => (list.some((o) => o.id === outlet.id) ? list.map((o) => (o.id === outlet.id ? outlet : o)) : [...list, outlet]));

  return (
    <CmsPage
      title="News outlets"
      intro="Websites whose stories the automatic drafts are based on. Every article names its sources."
      action={<Button label="Add an outlet" compact onPress={() => setEditing('new')} />}>
      <NewsroomPanel onFinished={() => void refresh()} />
      <Saved>{message}</Saved>
      {error && !data && <StateBlock title="The outlets could not be loaded" message={error} onRetry={retry} />}
      {!error && !data && <StateBlock loading />}
      {data?.length === 0 && <StateBlock title="No outlets yet" message="Add the first one, such as the business section of a newspaper." />}
      {data && data.length > 0 && (
        <View>
          {data.map((outlet) => (
            <Row
              key={outlet.id}
              outlet={outlet}
              onSaved={put}
              onEdit={() => setEditing(outlet)}
              onDelete={() => setDeleting(outlet)}
            />
          ))}
        </View>
      )}
      {editing && (
        <OutletForm
          outlet={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(outlet) => {
            put(outlet);
            setMessage(
              outlet.problem
                ? `${outlet.name} is saved, but it could not be read. See the reason below.`
                : outlet.enabled
                  ? `${outlet.name} saved. Its stories can be read.`
                  : `${outlet.name} saved.`,
            );
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Remove this outlet?"
        message={(outlet) => `${outlet.name} will not be read any more. Drafts and articles made from its stories stay.`}
        confirmLabel="Remove"
        onDelete={async (outlet) => {
          await api.adminDeleteOutlet(outlet.id);
          setData((list) => list.filter((o) => o.id !== outlet.id));
          setMessage(`${outlet.name} removed.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </CmsPage>
  );
}

function lastRead({ enabled, lastCheckedAt, lastSuccessAt, readBy, problem }: NewsOutlet): string {
  if (!lastCheckedAt) return enabled ? 'Not read yet.' : 'Not read yet. It is switched off.';
  if (problem) return lastSuccessAt ? `Last read without problems: ${formatDateTime(lastSuccessAt)}.` : 'Never read without problems.';
  const how = readBy === 'feed' ? ' from its news feed' : readBy === 'page' ? ' from the links on the page' : '';
  return `Last read: ${formatDateTime(lastCheckedAt)}${how}.`;
}

function Row({
  outlet,
  onSaved,
  onEdit,
  onDelete,
}: {
  outlet: NewsOutlet;
  onSaved: (outlet: NewsOutlet) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { id, name, url, enabled, problem } = outlet;
  /** The position the switch was just put in, until the server has answered. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function turn(on: boolean) {
    if (wanted !== null) return;
    setWanted(on);
    setError(null);
    try {
      onSaved(await api.adminSaveOutlet(id, { name, url, enabled: on }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setWanted(null);
  }

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.text}>
          <AppText variant="headlineSmall" level={2}>
            {name}
          </AppText>
          <AppText variant="small" numberOfLines={2} style={styles.address}>
            <TextLink href={url as Href}>{url.replace(/^https:\/\//, '')}</TextLink>
          </AppText>
          <AppText variant="meta">{lastRead(outlet)}</AppText>
        </View>
        <Toggle
          label={wanted === null ? (enabled ? 'On' : 'Off') : wanted ? 'Switching on' : 'Switching off'}
          name={name}
          value={wanted ?? enabled}
          onChange={(on) => void turn(on)}
        />
        <View style={styles.actions}>
          <Button label="Edit" variant="secondary" compact aria-label={`Edit ${name}`} onPress={onEdit} />
          <Button label="Remove" variant="ghost" compact aria-label={`Remove ${name}`} onPress={onDelete} />
        </View>
      </View>
      {problem && (
        <AppText variant="small" color={Colors.destructiveStrong}>
          {problem}
        </AppText>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </View>
  );
}

/** People often leave out the first part of an address. */
const fullAddress = (text: string) => (/^[a-z][a-z0-9+.-]*:/i.test(text.trim()) || !text.trim() ? text.trim() : `https://${text.trim()}`);

function OutletForm({
  outlet,
  onSaved,
  onClose,
}: {
  outlet: NewsOutlet | null;
  onSaved: (outlet: NewsOutlet) => void;
  onClose: () => void;
}) {
  const [initial] = useState({ name: outlet?.name ?? '', url: outlet?.url ?? '', enabled: outlet?.enabled ?? true });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const url = fullAddress(form.url);
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const urlError = isWebAddress(url) ? null : 'Enter a full address that starts with https://';
  return (
    <FormDialog
      title={outlet ? 'Edit outlet' : 'Add an outlet'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || urlError) return false;
        onSaved(await api.adminSaveOutlet(outlet?.id ?? null, { name: form.name.trim(), url, enabled: form.enabled }));
        return true;
      }}>
      <Field
        label="Name"
        hint="As it is shown to visitors under an article, such as Addis Fortune."
        value={form.name}
        maxLength={100}
        error={tried ? nameError : null}
        onChangeText={(name) => setForm({ ...form, name })}
      />
      <Field
        label="Address"
        hint="The website, one of its sections, or its news feed. It is tried when you save, which can take a few seconds."
        placeholder="https://"
        value={form.url}
        maxLength={1000}
        error={tried ? urlError : null}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(text) => setForm({ ...form, url: text })}
      />
      <Toggle label="Read this outlet" hint="Off keeps it in the list without reading it." value={form.enabled} onChange={(enabled) => setForm({ ...form, enabled })} />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 12, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.lg, rowGap: Spacing.sm },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0, gap: 3 },
  address: { overflowWrap: 'anywhere' } as object,
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
