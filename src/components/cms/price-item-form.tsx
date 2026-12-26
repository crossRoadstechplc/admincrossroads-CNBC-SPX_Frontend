import { useState } from 'react';

import type { PriceItem, PriceItemInput, PriceKind } from '@/lib/types';

import { Toggle } from './bits';
import { FormDialog } from './form-dialog';
import { checkItem, HOME_IS_FULL, newItem, PriceItemFields } from './price-item-fields';
import { PRICE_WORDS, toItemInput } from './price-rules';
import { Select } from './select';

const DECIMALS = ['0', '1', '2', '3', '4', '5', '6'].map((value) => ({ value, label: value }));

/** Adds one currency, commodity or company for the outlets to fill, or changes one. */
export function PriceItemForm({
  kind,
  item,
  homeFull,
  perBank,
  save,
  onClose,
}: {
  kind: PriceKind;
  item: PriceItem | null;
  /** The homepage has no room for this one. */
  homeFull: boolean;
  /** Chosen for each bank elsewhere. */
  perBank: boolean;
  save: (id: string | null, input: PriceItemInput) => Promise<void>;
  onClose: () => void;
}) {
  const [initial] = useState<PriceItemInput>(() => (item ? toItemInput(item) : newItem(kind)));
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (part: Partial<PriceItemInput>) => setForm((f) => ({ ...f, ...part }));
  const { input, errors } = checkItem(form);
  const homeError = !perBank && form.onHome && homeFull;
  return (
    <FormDialog
      title={item ? `Edit ${item.name}` : `Add ${PRICE_WORDS[kind].aOne} for outlets to fill`}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (Object.keys(errors).length || homeError) return false;
        await save(item?.id ?? null, input);
        return true;
      }}>
      <PriceItemFields form={form} errors={tried ? errors : {}} onChange={set} />
      <Select label="Decimals" options={DECIMALS} value={String(form.decimals)} onChange={(decimals) => set({ decimals: Number(decimals) })} />
      {!perBank && (
        <Toggle label="On the homepage" hint={homeError ? HOME_IS_FULL : undefined} value={form.onHome} onChange={(onHome) => set({ onHome })} />
      )}
      <Toggle label="Shown to visitors" value={form.visible} onChange={(visible) => set({ visible })} />
    </FormDialog>
  );
}
