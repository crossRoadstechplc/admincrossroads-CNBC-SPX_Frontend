import { Field } from '@/components/ui/field';
import type { PriceItemInput, PriceKind } from '@/lib/types';

import { Column, Columns } from './bits';
import { MOST_ON_HOME } from './price-rules';

const NAMES: Record<PriceKind, string> = {
  currency: 'Such as US dollar',
  commodity: 'As outlets write it, such as Coffee, Arabica',
  share: 'Such as Ethio telecom',
};

export const HOME_IS_FULL = `${MOST_ON_HOME} are on the homepage already. Take another one off first.`;

export const newItem = (kind: PriceKind): PriceItemInput => ({
  kind,
  name: '',
  code: '',
  unit: kind === 'commodity' ? '' : 'birr',
  decimals: 2,
  onHome: false,
  visible: true,
});

export type ItemErrors = Partial<Record<'name' | 'code' | 'unit', string>>;

/** The item as the server wants it, and what has to be corrected first. */
export function checkItem(form: PriceItemInput): { input: PriceItemInput; errors: ItemErrors } {
  const { kind } = form;
  const input = {
    ...form,
    name: form.name.trim(),
    code: kind === 'commodity' ? form.code : form.code.trim().toUpperCase(),
    unit: form.unit.trim(),
  };
  const errors: ItemErrors = {};
  if (!input.name) errors.name = 'Enter a name.';
  if (kind === 'currency' && !/^[A-Z]{3}$/.test(input.code)) errors.code = 'Enter three letters, such as USD.';
  if (kind === 'share' && !/^[A-Z0-9][A-Z0-9.-]*$/.test(input.code)) errors.code = 'Enter the code, with letters and digits only.';
  if (kind === 'commodity' && !input.unit) errors.unit = 'Enter what the price is for.';
  return { input, errors };
}

/** What the item is called, and its code, or for a commodity what its price is for. */
export function PriceItemFields({
  form,
  errors,
  known,
  onChange,
}: {
  form: Pick<PriceItemInput, 'kind' | 'name' | 'code' | 'unit'>;
  errors: ItemErrors;
  /** The unit comes from the list. */
  known?: boolean;
  onChange: (part: Partial<Pick<PriceItemInput, 'name' | 'code' | 'unit'>>) => void;
}) {
  const { kind } = form;
  return (
    <Columns>
      <Column wide>
        <Field label="Name" hint={NAMES[kind]} value={form.name} maxLength={100} error={errors.name} onChangeText={(name) => onChange({ name })} />
      </Column>
      {!(kind === 'commodity' && known) && (
        <Column>
          {kind === 'commodity' ? (
            <Field label="Unit" hint="Such as USD per pound" value={form.unit} maxLength={30} error={errors.unit} onChangeText={(unit) => onChange({ unit })} />
          ) : (
            <Field
              label="Code"
              hint={kind === 'currency' ? 'Such as USD' : 'Such as TELE'}
              value={form.code}
              maxLength={kind === 'currency' ? 3 : 12}
              autoCapitalize="characters"
              autoCorrect={false}
              error={errors.code}
              onChangeText={(code) => onChange({ code })}
            />
          )}
        </Column>
      )}
    </Columns>
  );
}
