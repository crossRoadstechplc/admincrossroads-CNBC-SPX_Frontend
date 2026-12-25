import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TextLink } from '@/components/legal';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { PriceKind, PriceSource, PriceSourceInput } from '@/lib/types';

import { MoveButtons, Saved, Toggle } from './bits';
import { DeleteDialog } from './delete-dialog';
import { FormDialog } from './form-dialog';
import { isWebAddress } from './format-text';
import { formatDateTime, moved } from './formats';
import { Section } from './page';
import { fullAddress, ofKind, PRICE_WORDS, toSourceInput } from './price-rules';
import type { PricePartProps } from './price-types';
import { useSaveLatest } from './use-save-latest';

/** The websites where prices of one kind are read. */
export function PriceSources({ kind, data, work, send, setData, refresh }: PricePartProps) {
  const [editing, setEditing] = useState<PriceSource | 'new' | null>(null);
  const [deleting, setDeleting] = useState<PriceSource | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const sources = ofKind(data.sources, kind);
  const { many } = PRICE_WORDS[kind];
  const order = useSaveLatest<string[]>((ids) => send(() => api.adminOrderPriceSources(kind, ids)), () => void refresh());
  // Another outlet may be the shown one now.
  useEffect(() => {
    if (order.saved) void refresh();
  }, [order.saved, refresh]);

  function move(from: number, to: number) {
    const ids = moved(sources, from, to).map(({ id }) => id);
    setMessage(null);
    setData((all) => ({
      ...all,
      sources: all.sources.map((source) => (source.kind === kind ? { ...source, position: ids.indexOf(source.id) + 1 } : source)),
    }));
    void order.push(ids);
  }

  return (
    <Section
      title="Outlets"
      intro={`Websites where ${many} are read. Visitors see the price of the first one that is on and has a price of the past three days. Some websites ask for permission first. Switch those on only when you have it.`}
      action={<Button label="Add an outlet" variant="secondary" compact aria-label={`Add an outlet for ${many}`} onPress={() => setEditing('new')} />}>
      {order.error && <Notice tone="error">The order could not be saved. {order.error}</Notice>}
      <Saved>{message ?? (order.saving ? 'Saving the order.' : order.saved ? 'Order saved.' : null)}</Saved>
      {!sources.length && <AppText variant="small">No outlets yet. Until there is one, prices are typed by hand.</AppText>}
      <View>
        {sources.map((source, index) => (
          <Row
            key={source.id}
            source={source}
            index={index}
            count={sources.length}
            work={work}
            onMove={move}
            onEdit={() => setEditing(source)}
            onDelete={() => setDeleting(source)}
          />
        ))}
      </View>
      {editing && (
        <SourceForm
          kind={kind}
          source={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          save={async (id, input) => {
            await work(() => api.adminSavePriceSource(id, input));
            setMessage(`${input.name} saved.`);
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Remove this outlet?"
        message={(source) => `${source.name} is removed with all its past prices. This cannot be undone. To only stop reading it, switch it off.`}
        confirmLabel="Remove"
        onDelete={async (source) => {
          await work(() => api.adminDeletePriceSource(source.id));
          setMessage(`${source.name} removed.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </Section>
  );
}

function lastRead({ enabled, lastCheckedAt, lastSuccessAt, problem }: PriceSource): string {
  if (!lastCheckedAt) return enabled ? 'Not read yet.' : 'Not read yet. It is switched off.';
  if (problem) return lastSuccessAt ? `Last read without problems: ${formatDateTime(lastSuccessAt)}.` : 'Never read without problems.';
  return `Last read: ${formatDateTime(lastCheckedAt)}.`;
}

function Row({
  source,
  index,
  count,
  work,
  onMove,
  onEdit,
  onDelete,
}: Pick<PricePartProps, 'work'> & {
  source: PriceSource;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { id, name, url, enabled, problem } = source;
  /** The position the switch was just put in, until the server has answered. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function turn(on: boolean) {
    if (wanted !== null) return;
    setWanted(on);
    setError(null);
    try {
      await work(() => api.adminSavePriceSource(id, { ...toSourceInput(source), enabled: on }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setWanted(null);
  }

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.text}>
          <AppText variant="headlineSmall" level={3}>
            {name}
          </AppText>
          <AppText variant="small" numberOfLines={2} style={styles.address}>
            <TextLink href={url as Href}>{url.replace(/^https:\/\//, '')}</TextLink>
          </AppText>
          <AppText variant="meta">{lastRead(source)}</AppText>
        </View>
        <Toggle
          label={wanted === null ? (enabled ? 'On' : 'Off') : wanted ? 'Switching on' : 'Switching off'}
          name={name}
          value={wanted ?? enabled}
          onChange={(on) => void turn(on)}
        />
        <View style={styles.actions}>
          {count > 1 && <MoveButtons name={name} index={index} count={count} onMove={onMove} />}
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

function SourceForm({
  kind,
  source,
  save,
  onClose,
}: {
  kind: PriceKind;
  source: PriceSource | null;
  save: (id: string | null, input: PriceSourceInput) => Promise<void>;
  onClose: () => void;
}) {
  const [initial] = useState({ name: source?.name ?? '', url: source?.url ?? '', enabled: source?.enabled ?? true });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const url = fullAddress(form.url);
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const urlError = isWebAddress(url) ? null : 'Enter a full address that starts with https://';
  return (
    <FormDialog
      title={source ? 'Edit outlet' : `Add an outlet for ${PRICE_WORDS[kind].many}`}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || urlError) return false;
        await save(source?.id ?? null, { kind, name: form.name.trim(), url, enabled: form.enabled });
        return true;
      }}>
      <Field
        label="Name"
        hint="Shown to visitors as the source."
        value={form.name}
        maxLength={100}
        error={tried ? nameError : null}
        onChangeText={(name) => setForm({ ...form, name })}
      />
      <Field
        label="Address"
        hint={`The page with the prices on it, not only the website.${source ? ' After a change of address, the first prices wait for you to check.' : ''}`}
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
