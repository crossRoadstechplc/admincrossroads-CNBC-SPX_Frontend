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
import type { PriceItem, PriceKind, PriceSource, PriceSourceInput } from '@/lib/types';

import { MoveButtons, Saved, Toggle } from './bits';
import { DeleteDialog } from './delete-dialog';
import { FormDialog } from './form-dialog';
import { isWebAddress } from './format-text';
import { formatDateTime, moved } from './formats';
import { Section } from './page';
import { fullAddress, ofKind, PRICE_WORDS, toSourceInput } from './price-rules';
import type { PricePartProps } from './price-types';
import { TickBox } from './tick-box';
import { dayInEthiopia } from './typed-price-fields';
import { useSaveLatest } from './use-save-latest';

const DAY = 86_400_000;
/** The site leaves out prices that are older. */
const FRESH_DAYS = 3;

/** Whether the homepage has something to show from this bank. */
function hasFresh({ id, lastSuccessAt }: PriceSource, items: PriceItem[], now: number): boolean {
  // Without the prices of each bank, the last reading says nearly the same.
  if (items.some((item) => !item.latest)) return lastSuccessAt !== null && now - Date.parse(lastSuccessAt) < FRESH_DAYS * DAY;
  const oldest = dayInEthiopia(now - FRESH_DAYS * DAY);
  return items.some(
    (item) => item.onHome && item.visible && item.latest?.some(({ sourceId, asOf }) => sourceId === id && dayInEthiopia(Date.parse(asOf)) >= oldest),
  );
}

/** The websites where prices of one kind are read. */
export function PriceSources({ kind, data, work, send, setData, refresh }: PricePartProps) {
  const [editing, setEditing] = useState<PriceSource | 'new' | null>(null);
  const [deleting, setDeleting] = useState<PriceSource | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const sources = ofKind(data.sources, kind);
  const { many } = PRICE_WORDS[kind];
  const first = kind === 'currency' ? 'The first one is the first tab on the site. ' : 'Visitors see the price of the first one. ';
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
      action={<Button label="Add an outlet" variant="secondary" compact aria-label={`Add an outlet for ${many}`} onPress={() => setEditing('new')} />}>
      {order.error && <Notice tone="error">The order could not be saved. {order.error}</Notice>}
      <Saved>{message ?? (order.saving ? 'Saving the order.' : order.saved ? 'Order saved.' : null)}</Saved>
      <AppText variant="small">
        {sources.length > 1 ? first : sources.length ? '' : 'No outlets yet. '}Some websites ask for permission first.
      </AppText>
      <View>
        {sources.map((source, index) => (
          <Row
            key={source.id}
            source={source}
            items={kind === 'currency' ? ofKind(data.items, kind) : []}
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
        message={(source) => `${source.name} is removed with all its past prices. This cannot be undone. To only ${source.url ? 'stop reading' : 'hide'} it, switch it off.`}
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
  items,
  index,
  count,
  work,
  onMove,
  onEdit,
  onDelete,
}: Pick<PricePartProps, 'work'> & {
  source: PriceSource;
  /** The currencies, whose prices decide whether a bank shows on the homepage. */
  items: PriceItem[];
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { id, kind, name, shortName, url, problem } = source;
  /** What was just switched or ticked, until the server has answered. */
  const [wanted, setWanted] = useState<{ enabled?: boolean; onHome?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const enabled = wanted?.enabled ?? source.enabled;
  const onHome = wanted?.onHome ?? source.onHome;
  const fresh = hasFresh(source, items, now);

  async function change(what: { enabled?: boolean; onHome?: boolean }) {
    if (wanted) return;
    setWanted(what);
    setError(null);
    try {
      await work(() => api.adminSavePriceSource(id, { ...toSourceInput(source), ...what }));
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
            {url ? <TextLink href={url as Href}>{url.replace(/^https:\/\//, '')}</TextLink> : 'Prices by hand'}
          </AppText>
          {kind === 'currency' && shortName ? <AppText variant="meta">For visitors: {shortName}</AppText> : null}
          {url ? <AppText variant="meta">{lastRead(source)}</AppText> : null}
        </View>
        <Toggle
          label={wanted?.enabled === undefined ? (enabled ? 'On' : 'Off') : enabled ? 'Switching on' : 'Switching off'}
          name={name}
          value={enabled}
          onChange={(on) => void change({ enabled: on })}
        />
        {kind === 'currency' && (
          <TickBox label="On the homepage" name={name} value={onHome} onChange={(on) => void change({ onHome: on })} />
        )}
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
      {kind === 'currency' && source.onHome && !(source.enabled && fresh) && (
        <AppText variant="small">{source.enabled ? 'Not on the homepage now: no fresh price for the currencies there.' : 'Not on the homepage now: switched off.'}</AppText>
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
  const [initial] = useState({ name: source?.name ?? '', url: source?.url ?? '', enabled: source?.enabled ?? true, shortName: source?.shortName ?? '' });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const url = fullAddress(form.url);
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const byHand = kind === 'currency' && !url;
  const urlError = byHand || isWebAddress(url) ? null : `Enter a full address that starts with https://${kind === 'currency' ? ', or leave it empty' : ''}.`;
  return (
    <FormDialog
      title={source ? 'Edit outlet' : `Add an outlet for ${PRICE_WORDS[kind].many}`}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || urlError) return false;
        await save(source?.id ?? null, {
          kind,
          name: form.name.trim(),
          url,
          enabled: form.enabled,
          ...(kind === 'currency' && { shortName: form.shortName.trim() }),
        });
        return true;
      }}>
      <Field
        label="Name"
        value={form.name}
        maxLength={100}
        error={tried ? nameError : null}
        onChangeText={(name) => setForm({ ...form, name })}
      />
      {kind === 'currency' && (
        <Field
          label="Short name for visitors (optional)"
          hint="Such as Commercial Bank"
          value={form.shortName}
          maxLength={40}
          onChangeText={(shortName) => setForm({ ...form, shortName })}
        />
      )}
      <Field
        label={kind === 'currency' ? 'Address (optional)' : 'Address'}
        hint={`The page with the prices.${kind === 'currency' ? ' Without it, prices are typed by hand.' : ''}${source?.url ? ' After a change, the first prices wait for your check.' : ''}`}
        placeholder="https://"
        value={form.url}
        maxLength={1000}
        error={tried ? urlError : null}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(text) => setForm({ ...form, url: text })}
      />
      <Toggle label={byHand ? 'Show this bank' : 'Read this outlet'} value={form.enabled} onChange={(enabled) => setForm({ ...form, enabled })} />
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
