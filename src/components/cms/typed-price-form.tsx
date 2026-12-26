import { useState } from 'react';
import { View } from 'react-native';

import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import type { PriceItem, PriceSource, TypedPrice } from '@/lib/types';

import { FormDialog } from './form-dialog';
import { checkTyped, doubtAbout, lastOf, lastPrice, newTyped, published, TypedPriceFields, type TypedErrors, type TypedForm } from './typed-price-fields';

/** One price typed by hand. It is live at once, so an unusual one is asked about first. */
export function TypedPriceForm({
  item,
  banks,
  bank,
  save,
  onClose,
}: {
  item: PriceItem;
  /** Null when the price has a source in words instead of a bank. */
  banks: PriceSource[] | null;
  /** Chosen at first. */
  bank?: string;
  /** `words` say what happened, with the bank. */
  save: (price: TypedPrice, words: string) => Promise<void>;
  onClose: () => void;
}) {
  const { kind, name, unit, decimals, current } = item;
  const [initial] = useState(() => ({ ...newTyped(current), ...(bank && { bank }) }));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<TypedErrors>({});
  const [asked, setAsked] = useState(false);
  const last = lastOf(item, form, banks);
  const doubt = asked ? doubtAbout(item, last, form.value) : null;
  const lastWords = last && <AppText variant="small">Last price: {lastPrice(last, decimals)}.</AppText>;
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
        const checked = checkTyped(kind, form, banks);
        setErrors(checked.errors);
        if (!checked.price) return false;
        if (!asked && doubtAbout(item, last, form.value)) {
          setAsked(true);
          return false;
        }
        await save(checked.price, banks ? published(item, form, banks, last) : `The price of ${name} is published.`);
        return true;
      }}>
      {!banks && lastWords}
      <TypedPriceFields kind={kind} unit={unit} form={form} banks={banks} errors={errors} onChange={change} />
      {/* Of the chosen bank, so it stands after the choice. */}
      {banks && <View aria-live="polite">{lastWords}</View>}
      {doubt && <Notice>{doubt}</Notice>}
    </FormDialog>
  );
}
