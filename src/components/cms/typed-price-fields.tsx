import { Field } from '@/components/ui/field';
import { formatDate, formatNumber } from '@/hooks/format';
import type { Price, PriceItem, PriceKind, TypedPrice } from '@/lib/types';

import { Column, Columns } from './bits';
import { isWebAddress } from './format-text';
import { readNumber } from './formats';
import { fullAddress, isLargeStep, PRICE_WORDS, stepWords } from './price-rules';
import { WhenFields } from './when-fields';

const NOT_A_NUMBER = 'Enter a number above zero, such as 1,234.56.';

/** A price as typed. */
export interface TypedForm {
  value: string;
  selling: string;
  /** 2026-12-31 */
  date: string;
  source: string;
  url: string;
}

/** The day of a moment in Ethiopia, whatever clock the admin has. Prices are kept by that day. */
export const dayInEthiopia = (time: number) => new Date(time + 3 * 3_600_000).toISOString().slice(0, 10);

/** A price typed before often comes from the same place. */
export function newTyped(current: Price | null = null): TypedForm {
  const same = current?.sourceId === null ? current : null;
  return { value: '', selling: '', date: dayInEthiopia(Date.now()), source: same?.sourceName ?? '', url: same?.sourceUrl ?? '' };
}

export type TypedErrors = Partial<Record<keyof TypedForm, string>>;

/** The price as the server wants it, or what has to be corrected first. `now` decides what is in the future. */
export function checkTyped(kind: PriceKind, form: TypedForm, now = Date.now()): { price: TypedPrice | null; errors: TypedErrors } {
  const value = readNumber(form.value);
  const selling = kind === 'currency' && form.selling.trim() ? readNumber(form.selling) : null;
  const url = fullAddress(form.url);
  const errors: TypedErrors = {};
  if (value === null || value <= 0) errors.value = NOT_A_NUMBER;
  if (kind === 'currency' && form.selling.trim()) {
    if (selling === null || selling <= 0) errors.selling = NOT_A_NUMBER;
    else if (value !== null && selling < value) errors.selling = 'Selling cannot be lower than buying.';
  }
  const today = dayInEthiopia(now);
  const day = Date.parse(`${form.date.trim()}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(form.date.trim()) || Number.isNaN(day)) errors.date = 'Enter the day of the price.';
  else if (form.date.trim() > today) errors.date = 'This day is in the future.';
  if (!form.source.trim()) errors.source = 'Enter where the price comes from.';
  if (url && !isWebAddress(url)) errors.url = 'Enter a full address that starts with https://, or leave it empty.';
  if (value === null || Object.keys(errors).length) return { price: null, errors };
  return {
    errors,
    price: {
      value,
      ...(selling !== null && { selling }),
      asOf: form.date.trim() === today ? new Date(now).toISOString() : form.date.trim(),
      sourceName: form.source.trim(),
      ...(url && { sourceUrl: url }),
    },
  };
}

/** "156.20 on 24 Dec 2026, National Bank of Ethiopia" */
export const lastPrice = (current: Price, decimals: number) =>
  [`${formatNumber(current.value, decimals)} on ${formatDate(current.asOf)}`, current.sourceName].filter(Boolean).join(', ');

/** Why the number may be a slip, or null. The server lets a person decide. */
export function doubtAbout({ kind, current, decimals }: Pick<PriceItem, 'kind' | 'current' | 'decimals'>, typed: string): string | null {
  const value = readNumber(typed);
  if (value === null || !current || !isLargeStep(kind, value, current.value)) return null;
  return `This is ${stepWords(value, current.value)} than the last price, ${lastPrice(current, decimals)}. Check it, then press Publish anyway.`;
}

/** The price, its day, and who gave it. */
export function TypedPriceFields({
  kind,
  unit,
  form,
  errors,
  onChange,
}: {
  kind: PriceKind;
  unit: string;
  form: TypedForm;
  errors: TypedErrors;
  onChange: (part: Partial<TypedForm>) => void;
}) {
  const currency = kind === 'currency';
  return (
    <>
      <Columns>
        <Column>
          <Field
            label={PRICE_WORDS[kind].value}
            hint={currency ? 'Birr for one unit' : kind === 'share' && /^(birr|etb)?$/i.test(unit.trim()) ? 'Birr for one share' : unit.trim() || undefined}
            value={form.value}
            maxLength={20}
            inputMode="decimal"
            error={errors.value}
            onChangeText={(value) => onChange({ value })}
          />
        </Column>
        {currency && (
          <Column>
            <Field
              label="Selling (optional)"
              hint="Birr for one unit"
              value={form.selling}
              maxLength={20}
              inputMode="decimal"
              error={errors.selling}
              onChangeText={(selling) => onChange({ selling })}
            />
          </Column>
        )}
        <Column>
          <WhenFields date={form.date} error={errors.date} onChange={(date) => onChange({ date })} />
        </Column>
      </Columns>
      <Columns>
        <Column>
          <Field
            label="Source"
            hint="Such as National Bank of Ethiopia"
            value={form.source}
            maxLength={100}
            error={errors.source}
            onChangeText={(source) => onChange({ source })}
          />
        </Column>
        <Column>
          <Field
            label="Link to the source (optional)"
            hint="Starts with https://"
            value={form.url}
            maxLength={1000}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect={false}
            error={errors.url}
            onChangeText={(url) => onChange({ url })}
          />
        </Column>
      </Columns>
    </>
  );
}
