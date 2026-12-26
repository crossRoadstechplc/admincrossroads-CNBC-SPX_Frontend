import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { itemNote } from '@/components/price-parts';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { PriceItem, PriceKind } from '@/lib/types';

import { Saved, Toggle } from './bits';
import { Panel, PanelGroup } from './panel';
import { checkItem, HOME_IS_FULL, newItem, PriceItemFields, type ItemErrors } from './price-item-fields';
import { bankName, banksFor, isPerBank, MOST_ON_HOME, ofKind, sameItem } from './price-rules';
import type { PricePartProps } from './price-types';
import {
  bankOf,
  checkTyped,
  doubtAbout,
  lastOf,
  lastPrice,
  newTyped,
  published,
  TypedPriceFields,
  type TypedErrors,
  type TypedForm,
} from './typed-price-fields';
import { useUnsavedGuard } from './use-unsaved-guard';

const KINDS = [
  { value: 'currency', label: 'Currency' },
  { value: 'commodity', label: 'Commodity' },
  { value: 'share', label: 'Share' },
] as const satisfies readonly { value: PriceKind; label: string }[];

type Form = TypedForm & { name: string; code: string; unit: string; onHome: boolean };
const empty = (): Form => ({ ...newTyped(), name: '', code: '', unit: '', onHome: false });

/** As many decimals as the admin typed, within what the server keeps. */
const decimalsOf = (texts: string[]) => Math.min(6, Math.max(2, ...texts.map((text) => (text.trim().split('.')[1] ?? '').length)));

const namedItem = (item: PriceItem) => [item.name, itemNote(item) && `(${itemNote(item)})`].filter(Boolean).join(' ');

/** One form that puts a currency, commodity or share on the site with its price, whether it is in the list already or not. */
export function ManualPrice({ kind: tab, data, work, refresh, onPublished }: PricePartProps & { onPublished: (kind: PriceKind) => void }) {
  /** Follows the open tab until something is typed or chosen. */
  const [picked, setPicked] = useState<PriceKind | null>(null);
  const kind = picked ?? tab;
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<ItemErrors & TypedErrors & { onHome?: string }>({});
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ text: string; asNew?: boolean } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const guard = useUnsavedGuard(
    [form.name, form.code, form.unit, form.value, form.selling, form.source, form.url].some((text) => text.trim()),
    'The price you typed has not been published.',
  );

  const items = ofKind(data.items, kind);
  const code = kind === 'commodity' ? '' : form.code;
  const same = sameItem(items, form.name, code);
  const banks = banksFor(kind, data);
  const bank = bankOf(form, banks);
  /** Each bank has a homepage choice of its own. A new one starts empty. */
  const perBank = isPerBank(kind, data);
  const taken = perBank ? (bank?.homeItems?.length ?? 0) : items.filter((item) => item.onHome).length;
  const last = lastOf(same, form, banks);
  const doubt = asked && same ? doubtAbout(same, last, form.value) : null;

  function change(part: Partial<Form>) {
    setPicked(kind);
    setForm((f) => ({ ...f, ...part }));
    setErrors((all) => ({ ...all, ...Object.fromEntries(Object.keys(part).map((field) => [field, undefined])) }));
    setAsked(false);
    setMessage(null);
    setFailed(null);
  }

  async function publish() {
    if (busy) return;
    const typed = checkTyped(kind, form, banks);
    const { input, errors: wrong } = checkItem({
      ...newItem(kind),
      name: form.name,
      code,
      ...(kind === 'commodity' && { unit: form.unit }),
      decimals: decimalsOf(kind === 'currency' ? [form.value, form.selling] : [form.value]),
      onHome: form.onHome,
    });
    const full = !same && form.onHome && taken >= MOST_ON_HOME;
    const found = { ...typed.errors, ...(same ? {} : wrong), ...(full && { onHome: HOME_IS_FULL }) };
    setErrors(found);
    setFailed(null);
    setMessage(null);
    if (!typed.price || Object.keys(found).length) return setFailed({ text: 'Correct the fields marked in red.' });
    if (same && !asked && doubtAbout(same, last, form.value)) return setAsked(true);

    const { price } = typed;
    setBusy(true);
    try {
      await work(() => (same ? api.adminTypePrice(same.id, price) : api.adminSavePriceItem(null, { ...input, price })));
      const at = banks ? ` at ${bank ? bankName(bank) : form.source.trim()}` : '';
      setMessage(same ? published(same, form, banks, last) : `${input.name}${at} is published.`);
      setForm(empty());
      setErrors({});
      setAsked(false);
      setPicked(null);
      onPublished(kind);
    } catch (e) {
      setFailed({ text: errorMessage(e), asNew: !same });
      // Somebody else may have added it meanwhile. Then the form offers to publish the price there.
      void refresh();
    }
    setBusy(false);
  }

  return (
    <PanelGroup>
      <Panel name="manual-price" title="Add a price by hand" initiallyOpen>
        <View style={styles.form}>
          <Choice
            label="What it is"
            options={KINDS}
            value={kind}
            disabled={busy}
            onChange={(next) => {
              change({});
              setErrors({});
              setPicked(next);
            }}
          />
          <PriceItemFields form={{ ...form, kind }} errors={errors} known={Boolean(same)} onChange={change} />
          <View aria-live="polite" style={!same && styles.silent}>
            {same && (
              <Notice announce={false}>
                {namedItem(same)} is already in the list. Publish adds this price to it.
                {last ? ` Last price: ${lastPrice(last, same.decimals)}.` : ''}
                {same.visible ? '' : ' It is hidden from visitors.'}
              </Notice>
            )}
          </View>
          <TypedPriceFields kind={kind} unit={same?.unit ?? (kind === 'commodity' ? form.unit : 'birr')} form={form} banks={banks} errors={errors} onChange={change} />
          {!same && (
            <Toggle
              label={perBank && bank ? `Show on the homepage for ${bankName(bank)}` : 'Show on the homepage'}
              value={form.onHome}
              disabled={busy}
              onChange={(onHome) => change({ onHome })}
            />
          )}
          {errors.onHome && !same && form.onHome && taken >= MOST_ON_HOME && <Notice tone="error">{errors.onHome}</Notice>}
          {doubt && <Notice>{doubt}</Notice>}
          {/* Refused as a double: the notice above already says how to go on. */}
          {failed && !(failed.asNew && same) && <Notice tone="error">{failed.text}</Notice>}
          <Saved>{message}</Saved>
          <View style={styles.button}>
            <Button label={doubt ? 'Publish anyway' : 'Publish'} loading={busy} onPress={() => void publish()} />
          </View>
        </View>
      </Panel>
      {guard.dialog}
    </PanelGroup>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.md },
  // Stays in the page for screen readers, without the gap an empty row would leave.
  silent: { position: 'absolute' },
  button: { alignItems: 'flex-start' },
});
