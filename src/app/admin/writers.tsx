import type { Metadata } from 'expo-router/server';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ItemTags, Saved, Toggle } from '@/components/cms/bits';
import { DeleteDialog } from '@/components/cms/delete-dialog';
import { FormDialog } from '@/components/cms/form-dialog';
import { isWebAddress } from '@/components/cms/format-text';
import { CmsPage } from '@/components/cms/page';
import { useAdminData } from '@/components/cms/use-admin-data';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import type { Writer } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Writers | ${APP_NAME}`, robots: { index: false } };
}

const load = () => api.adminListWriters();

export default function WritersScreen() {
  const { data, error, retry, setData } = useAdminData(load);
  const [editing, setEditing] = useState<Writer | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Writer | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <CmsPage
      title="Writers"
      intro="The people whose names appear on articles."
      action={<Button label="Add a writer" compact onPress={() => setEditing('new')} />}>
      <Saved>{message}</Saved>
      {error && !data && <StateBlock title="The writers could not be loaded" message={error} onRetry={retry} />}
      {!error && !data && <StateBlock loading />}
      {data?.length === 0 && <StateBlock title="No writers yet" message="Add the first one to put a name on an article." />}
      {data && data.length > 0 && (
        <View>
          {data.map((writer) => (
            <View key={writer.id} style={styles.row}>
              <Photo key={writer.photoUrl} name={writer.name} url={writer.photoUrl} />
              <View style={styles.text}>
                <AppText variant="headlineSmall" level={2}>
                  {writer.name}
                </AppText>
                {writer.role !== '' && (
                  <AppText variant="small" color={Colors.text}>
                    {writer.role}
                  </AppText>
                )}
                {writer.bio !== '' && (
                  <AppText variant="small" numberOfLines={2}>
                    {writer.bio}
                  </AppText>
                )}
                <ItemTags isSample={writer.isSample} />
              </View>
              <View style={styles.actions}>
                <Button label="Edit" variant="secondary" compact aria-label={`Edit ${writer.name}`} onPress={() => setEditing(writer)} />
                <Button label="Delete" variant="ghost" compact aria-label={`Delete ${writer.name}`} onPress={() => setDeleting(writer)} />
              </View>
            </View>
          ))}
        </View>
      )}
      {editing && (
        <WriterForm
          writer={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(writer) => {
            setData((list) => [...list.filter((w) => w.id !== writer.id), writer].sort((a, b) => a.name.localeCompare(b.name)));
            setMessage(`${writer.name} saved.`);
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Delete this writer?"
        message={(writer) => `${writer.name} will be removed. Their articles stay, without a writer’s name. This cannot be undone.`}
        onDelete={async (writer) => {
          await api.adminDeleteWriter(writer.id);
          setData((list) => list.filter((w) => w.id !== writer.id));
          setMessage(`${writer.name} deleted.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </CmsPage>
  );
}

/** The writer's photo, or their initials, as visitors see it. */
function Photo({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => [...part][0])
    .slice(0, 2)
    .join('');
  return (
    <View aria-hidden style={styles.photo}>
      {url && !failed ? (
        <Image source={{ uri: url }} style={styles.image} contentFit="cover" alt="" onError={() => setFailed(true)} />
      ) : (
        <AppText variant="headlineSmall" color={Colors.onPrimary}>
          {initials}
        </AppText>
      )}
    </View>
  );
}

function WriterForm({ writer, onSaved, onClose }: { writer: Writer | null; onSaved: (writer: Writer) => void; onClose: () => void }) {
  const [initial] = useState({
    name: writer?.name ?? '',
    role: writer?.role ?? '',
    bio: writer?.bio ?? '',
    photoUrl: writer?.photoUrl ?? '',
    isSample: writer?.isSample ?? false,
  });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const url = form.photoUrl.trim();
  const photoError = !url || isWebAddress(url) ? null : 'Enter a full address that starts with https://';
  return (
    <FormDialog
      title={writer ? 'Edit writer' : 'Add a writer'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || photoError) return false;
        onSaved(
          await api.adminSaveWriter(writer?.id ?? null, {
            ...form,
            name: form.name.trim(),
            role: form.role.trim(),
            bio: form.bio.trim(),
            photoUrl: url || null,
          }),
        );
        return true;
      }}>
      <Field label="Name" value={form.name} maxLength={100} error={tried ? nameError : null} onChangeText={(name) => setForm({ ...form, name })} />
      <Field label="Role" hint="Such as Markets editor" value={form.role} maxLength={100} onChangeText={(role) => setForm({ ...form, role })} />
      <Field label="About" value={form.bio} maxLength={1000} lines={4} onChangeText={(bio) => setForm({ ...form, bio })} />
      <Field
        label="Photo address"
        hint="Optional. Starts with https://. Without a photo, the initials are shown."
        value={form.photoUrl}
        error={tried ? photoError : null}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(photoUrl) => setForm({ ...form, photoUrl })}
      />
      <Photo key={url} name={form.name || '?'} url={url && !photoError ? url : null} />
      <Toggle label="This is a sample" hint="Shows a Sample label to visitors." value={form.isSample} onChange={(isSample) => setForm({ ...form, isSample })} />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 12,
  },
  photo: { width: 56, height: 56, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 3 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
