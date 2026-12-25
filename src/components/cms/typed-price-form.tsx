import { useState } from 'react';

import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { formatDate, formatNumber } from '@/hooks/format';
import type { PriceItem, TypedPrice } from '@/lib/types';

import { Column, Columns } from './bits';
import { FormDialog } from './form-dialog';
import { isWebAddress } from './format-text';
import { fromLocalParts, readNumber, toLocalParts } from './formats';
import { fullAddress, isLargeStep, PRICE_WORDS, stepWords } from './price-rules';
import { WhenFields } from './when-fields';

/** Allows a little for clocks that differ. */
const SOON = 10 * 60_000;
const NOT_A_NUMBER = 'Enter a number above zero, such as 1,234.56.';

/** One price typed by hand. It is live at once, so an unusual one is asked about first. */
export function TypedPriceForm({
  item,
  save,
  onClose,
}: {
  item: PriceItem;
  save: (price: TypedPrice) => Promise<void>;
  onClose: () => void;
}) {
  const { kind, name, unit, decimals, current } = item;
  const currency = kind === 'currency';
  const [initial] = useState(() => {
    // A price typed before often comes from the same place.
    const same = current?.sourceId === null ? current : null;
    return { value: '', selling: '', ...toLocalParts(new Date()), source: same?.sourceName ?? '', url: same?.sourceUrl ?? '' };
  });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const [asked, setAsked] = useState(false);
  const set = (part: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...part }));
    // Other numbers are a new question.
    setAsked(false);
  };

  const value = readNumber(form.value);
  const selling = readNumber(form.selling);
  const at = fromLocalParts(form.date, form.time);
  const url = fullAddress(form.url);
  const valueError = value !== null && value > 0 ? null : NOT_A_NUMBER;
  const sellingError =
    !currency || !form.selling.trim()
      ? null
      : selling === null || selling <= 0
        ? NOT_A_NUMBER
        : value !== null && selling < value
          ? 'Selling cannot be lower than buying.'
          : null;
  const sourceError = form.source.trim() ? null : 'Enter where the price comes from.';
  const urlError = !url || isWebAddress(url) ? null : 'Enter a full address that starts with https://, or leave it empty.';

  const last = current && formatNumber(current.value, decimals);
  const doubt =
    value !== null && current !== null && isLargeStep(kind, value, current.value)
      ? `This is ${stepWords(value, current.value)} than the last price, ${last} on ${formatDate(current.asOf)}.`
      : null;
  /** Read once when saving, because the clock moves on. */
  const [late, setLate] = useState(false);
  const whenError = !at ? 'Enter a date and a time.' : late ? 'This is in the future.' : null;

  return (
    <FormDialog
      title={`Type a price for ${name}`}
      confirmLabel={asked && doubt ? 'Publish anyway' : 'Publish'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        const isLate = Boolean(at && at.getTime() > Date.now() + SOON);
        setLate(isLate);
        if (valueError || sellingError || sourceError || urlError || !at || isLate || value === null) return false;
        if (doubt && !asked) {
          setAsked(true);
          return false;
        }
        await save({
          value,
          ...(currency && selling !== null && { selling }),
          asOf: at.toISOString(),
          sourceName: form.source.trim(),
          ...(url && { sourceUrl: url }),
        });
        return true;
      }}>
      <AppText variant="small">
        {last && current ? `Last price: ${last} on ${formatDate(current.asOf)}, ${current.sourceName}. ` : ''}The new one is published at once.
      </AppText>
      <Columns>
        <Column>
          <Field
            label={PRICE_WORDS[kind].value}
            hint={currency ? 'Birr for one unit.' : unit || 'Birr for one share.'}
            value={form.value}
            maxLength={20}
            inputMode="decimal"
            error={tried ? valueError : null}
            onChangeText={(text) => set({ value: text })}
          />
        </Column>
        {currency && (
          <Column>
            <Field
              label="Selling (optional)"
              hint="Birr for one unit."
              value={form.selling}
              maxLength={20}
              inputMode="decimal"
              error={tried ? sellingError : null}
              onChangeText={(text) => set({ selling: text })}
            />
          </Column>
        )}
      </Columns>
      <WhenFields
        date={form.date}
        time={form.time}
        error={tried ? whenError : null}
        onChange={(date, time) => {
          set({ date, time });
          setLate(false);
        }}
      />
      <Field
        label="Source"
        hint="Shown to visitors, such as National Bank of Ethiopia."
        value={form.source}
        maxLength={100}
        error={tried ? sourceError : null}
        onChangeText={(source) => set({ source })}
      />
      <Field
        label="Address of the source (optional)"
        placeholder="https://"
        value={form.url}
        maxLength={1000}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={tried ? urlError : null}
        onChangeText={(text) => set({ url: text })}
      />
      {asked && doubt && <Notice>{doubt} Check it, then press Publish anyway.</Notice>}
    </FormDialog>
  );
}
