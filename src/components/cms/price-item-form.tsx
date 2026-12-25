import { useState } from 'react';

import { Field } from '@/components/ui/field';
import type { PriceItem, PriceItemInput, PriceKind } from '@/lib/types';

import { Column, Columns, Toggle } from './bits';
import { FormDialog } from './form-dialog';
import { MOST_ON_HOME, PRICE_WORDS, toItemInput } from './price-rules';
import { Select } from './select';

const DECIMALS = ['0', '1', '2', '3', '4', '5', '6'].map((value) => ({ value, label: value }));

const HINTS: Record<PriceKind, { name: string; code: string }> = {
  currency: { name: 'Such as US dollar.', code: 'The three letters of the currency, such as USD.' },
  commodity: { name: 'Such as Coffee, Arabica. Outlets are searched for this name.', code: '' },
  share: { name: 'The company, such as Ethio telecom.', code: 'The letters of the share on the exchange, such as TELE.' },
};

/** Adds or changes one currency, commodity or company. */
export function PriceItemForm({
  kind,
  item,
  homeFull,
  save,
  onClose,
}: {
  kind: PriceKind;
  item: PriceItem | null;
  /** The homepage has no room for this one. */
  homeFull: boolean;
  save: (id: string | null, input: PriceItemInput) => Promise<void>;
  onClose: () => void;
}) {
  const [initial] = useState<PriceItemInput>(() =>
    item
      ? toItemInput(item)
      : { kind, name: '', code: '', unit: kind === 'commodity' ? '' : 'birr', decimals: 2, onHome: false, visible: true },
  );
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (part: Partial<PriceItemInput>) => setForm((f) => ({ ...f, ...part }));
  const code = kind === 'commodity' ? form.code : form.code.trim().toUpperCase();
  const nameError = form.name.trim() ? null : 'Enter a name.';
  const codeError =
    kind === 'commodity' ? null : kind === 'currency' ? (/^[A-Z]{3}$/.test(code) ? null : 'Enter three letters, such as USD.') : /^[A-Z0-9][A-Z0-9.-]*$/.test(code) ? null : 'Enter the code, with letters and digits only.';
  const unitError = kind === 'commodity' && !form.unit.trim() ? 'Enter what the price is for.' : null;
  const homeError = form.onHome && homeFull ? `${MOST_ON_HOME} are on the homepage already. Take another one off first.` : null;
  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : `Add ${PRICE_WORDS[kind].aOne}`}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (nameError || codeError || unitError || homeError) return false;
        await save(item?.id ?? null, { ...form, name: form.name.trim(), code, unit: form.unit.trim() });
        return true;
      }}>
      <Field
        label="Name"
        hint={HINTS[kind].name}
        value={form.name}
        maxLength={100}
        error={tried ? nameError : null}
        onChangeText={(name) => set({ name })}
      />
      <Columns>
        <Column wide>
          {kind === 'commodity' ? (
            <Field
              label="Unit"
              hint="Such as USD per pound."
              value={form.unit}
              maxLength={30}
              error={tried ? unitError : null}
              onChangeText={(unit) => set({ unit })}
            />
          ) : (
            <Field
              label="Code"
              hint={HINTS[kind].code}
              value={form.code}
              maxLength={kind === 'currency' ? 3 : 12}
              autoCapitalize="characters"
              autoCorrect={false}
              error={tried ? codeError : null}
              onChangeText={(text) => set({ code: text })}
            />
          )}
        </Column>
        <Column>
          <Select label="Decimals" options={DECIMALS} value={String(form.decimals)} onChange={(decimals) => set({ decimals: Number(decimals) })} />
        </Column>
      </Columns>
      <Toggle label="On the homepage" hint={homeError ?? `At most ${MOST_ON_HOME}.`} value={form.onHome} onChange={(onHome) => set({ onHome })} />
      <Toggle label="Shown to visitors" value={form.visible} onChange={(visible) => set({ visible })} />
    </FormDialog>
  );
}
