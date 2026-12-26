import { useState } from 'react';

import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import type { PriceItem, TypedPrice } from '@/lib/types';

import { FormDialog } from './form-dialog';
import { checkTyped, doubtAbout, lastPrice, newTyped, TypedPriceFields, type TypedErrors, type TypedForm } from './typed-price-fields';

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
  const [initial] = useState(() => newTyped(current));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<TypedErrors>({});
  const [asked, setAsked] = useState(false);
  const doubt = asked ? doubtAbout(item, form.value) : null;
  const change = (part: Partial<TypedForm>) => {
    setForm((f) => ({ ...f, ...part }));
    setErrors((all) => ({ ...all, ...Object.fromEntries(Object.keys(part).map((field) => [field, undefined])) }));
    // Other numbers are a new question.
    setAsked(false);
  };

  return (
    <FormDialog
      title={`Type a price for ${name}`}
      confirmLabel={doubt ? 'Publish anyway' : 'Publish'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        const checked = checkTyped(kind, form);
        setErrors(checked.errors);
        if (!checked.price) return false;
        if (!asked && doubtAbout(item, form.value)) {
          setAsked(true);
          return false;
        }
        await save(checked.price);
        return true;
      }}>
      {current && <AppText variant="small">Last price: {lastPrice(current, decimals)}.</AppText>}
      <TypedPriceFields kind={kind} unit={unit} form={form} errors={errors} onChange={change} />
      {doubt && <Notice>{doubt}</Notice>}
    </FormDialog>
  );
}
