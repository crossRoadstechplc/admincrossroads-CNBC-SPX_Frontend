import { Field } from '@/components/ui/field';
import { formatDate, formatNumber } from '@/hooks/format';
import type { Price, PriceItem, PriceKind, PriceSource, TypedPrice } from '@/lib/types';

import { Column, Columns } from './bits';
import { isWebAddress } from './format-text';
import { readNumber } from './formats';
import { bankName, fullAddress, isLargeStep, PRICE_WORDS, stepWords } from './price-rules';
import { Select } from './select';
import { WhenFields } from './when-fields';

const NOT_A_NUMBER = 'Enter a number above zero, such as 1,234.56.';

const ANOTHER = 'another';

/** A price as typed. */
export interface TypedForm {
  value: string;
  selling: string;
  /** 2026-12-31 */
  date: string;
  /** The id of a bank, ANOTHER, or empty when none is chosen. */
  bank: string;
  /** The name of the source, or of a bank that is not in the list. */
  source: string;
  url: string;
}

/** The day of a moment in Ethiopia, whatever clock the admin has. Prices are kept by that day. */
export const dayInEthiopia = (time: number) => new Date(time + 3 * 3_600_000).toISOString().slice(0, 10);

/** A price typed before often comes from the same place. */
export function newTyped(current: Price | null = null): TypedForm {
  const same = current?.sourceId === null ? current : null;
  return { value: '', selling: '', date: dayInEthiopia(Date.now()), bank: '', source: same?.sourceName ?? '', url: same?.sourceUrl ?? '' };
}

/** What stands in the list of banks. A single bank needs no choice, and without any there is only the name. */
function pickedBank({ bank }: TypedForm, banks: PriceSource[]): string {
  if (!banks.length) return ANOTHER;
  if (bank === ANOTHER || banks.some(({ id }) => id === bank)) return bank;
  return banks.length === 1 ? banks[0].id : '';
}

/** The bank the price goes to. One in the list is also found by its name, as on the server. */
export function bankOf(form: TypedForm, banks: PriceSource[] | null): PriceSource | null {
  if (!banks) return null;
  const picked = pickedBank(form, banks);
  if (picked !== ANOTHER) return banks.find(({ id }) => id === picked) ?? null;
  const wanted = form.source.trim().toLowerCase();
  return (wanted && banks.find((bank) => [bank.name, bank.shortName].some((name) => name.trim().toLowerCase() === wanted))) || null;
}

type Last = Pick<Price, 'value' | 'asOf' | 'sourceName'>;

/** The price before: of the same bank when prices belong to banks. */
export function lastOf(item: PriceItem | null, form: TypedForm, banks: PriceSource[] | null): Last | null {
  if (!banks) return item?.current ?? null;
  const bank = bankOf(form, banks);
  const last = bank && item?.latest?.find(({ sourceId }) => sourceId === bank.id);
  return last ? { ...last, sourceName: bankName(bank) } : null;
}

export type TypedErrors = Partial<Record<keyof TypedForm, string>>;

/** The price as the server wants it, or what has to be corrected first. `now` decides what is in the future. */
export function checkTyped(
  kind: PriceKind,
  form: TypedForm,
  banks: PriceSource[] | null,
  now = Date.now(),
): { price: TypedPrice | null; errors: TypedErrors } {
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
  const bank = bankOf(form, banks);
  if (banks && !pickedBank(form, banks)) errors.bank = 'Choose a bank.';
  else if (!bank && !form.source.trim()) errors.source = banks ? 'Enter the name of the bank.' : 'Enter where the price comes from.';
  if (url && !isWebAddress(url)) errors.url = 'Enter a full address that starts with https://, or leave it empty.';
  if (value === null || Object.keys(errors).length) return { price: null, errors };
  return {
    errors,
    price: {
      value,
      ...(selling !== null && { selling }),
      asOf: form.date.trim() === today ? new Date(now).toISOString() : form.date.trim(),
      ...(bank && { sourceId: bank.id }),
      sourceName: bank?.name ?? form.source.trim(),
      ...(url && { sourceUrl: url }),
    },
  };
}

/** "156.20 on 24 Dec 2026, National Bank of Ethiopia" */
export const lastPrice = (current: Last, decimals: number) =>
  [`${formatNumber(current.value, decimals)} on ${formatDate(current.asOf)}`, current.sourceName].filter(Boolean).join(', ');

/** Why the number may be a slip, or null. The server lets a person decide. */
export function doubtAbout({ kind, decimals }: Pick<PriceItem, 'kind' | 'decimals'>, last: Last | null, typed: string): string | null {
  const value = readNumber(typed);
  if (value === null || !last || !isLargeStep(kind, value, last.value)) return null;
  return `This is ${stepWords(value, last.value)} than the last price, ${lastPrice(last, decimals)}. Check it, then press Publish anyway.`;
}

/** Says when visitors do not see what was just published. `last` is the price before it. */
export function published(item: PriceItem, form: TypedForm, banks: PriceSource[] | null, last: Last | null): string {
  if (!item.visible) return `The price is saved. ${item.name} is hidden from visitors.`;
  const bank = bankOf(form, banks);
  if (bank && !bank.enabled) return `The price is saved. ${bankName(bank)} is switched off, so visitors do not see it.`;
  if (last && dayInEthiopia(Date.parse(last.asOf)) > form.date) {
    return `The price is saved. Visitors still see the newer one: ${lastPrice(last, item.decimals)}.`;
  }
  return `The price of ${item.name}${banks ? ` at ${bank ? bankName(bank) : form.source.trim()}` : ''} is published.`;
}

/** The price, its day, and who gave it. */
export function TypedPriceFields({
  kind,
  unit,
  form,
  banks,
  errors,
  onChange,
}: {
  kind: PriceKind;
  unit: string;
  form: TypedForm;
  /** Null when the price has a source in words instead of a bank. */
  banks: PriceSource[] | null;
  errors: TypedErrors;
  onChange: (part: Partial<TypedForm>) => void;
}) {
  const currency = kind === 'currency';
  const picked = banks && pickedBank(form, banks);
  const naming = !banks || picked === ANOTHER;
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
        {banks && banks.length > 0 && (
          <Column>
            <Select
              label="Bank"
              options={[
                ...(picked ? [] : [{ value: '', label: 'Choose a bank' }]),
                ...banks.map((bank) => ({ value: bank.id, label: `${bankName(bank)}${bank.enabled ? '' : ' (switched off)'}` })),
                { value: ANOTHER, label: 'Another bank' },
              ]}
              value={picked ?? ''}
              error={errors.bank}
              onChange={(bank) => onChange({ bank })}
            />
          </Column>
        )}
        {naming && (
          <Column>
            <Field
              label={banks ? 'Name of the bank' : 'Source'}
              hint={banks ? undefined : 'Such as National Bank of Ethiopia'}
              value={form.source}
              maxLength={100}
              error={errors.source}
              onChangeText={(source) => onChange({ source })}
            />
          </Column>
        )}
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
