import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { itemNote } from '@/components/price-parts';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatChange, formatDate, formatNumber } from '@/hooks/format';
import { api } from '@/lib/api';
import type { PriceItem } from '@/lib/types';

import { MoveButtons, Saved, Tag } from './bits';
import { DeleteDialog } from './delete-dialog';
import { moved } from './formats';
import { Section } from './page';
import { HOME_IS_FULL } from './price-item-fields';
import { PriceItemForm } from './price-item-form';
import { banksFor, isPerBank, MOST_ON_HOME, ofKind, PRICE_WORDS, toItemInput } from './price-rules';
import type { PricePartProps } from './price-types';
import { TickBox } from './tick-box';
import { TypedPriceForm } from './typed-price-form';
import { useSaveLatest } from './use-save-latest';

/** What visitors see of one kind, and in which order. */
export function PriceItems({ kind, data, work, send, setData, refresh }: PricePartProps) {
  const [editing, setEditing] = useState<PriceItem | 'new' | null>(null);
  const [typing, setTyping] = useState<PriceItem | null>(null);
  const [deleting, setDeleting] = useState<PriceItem | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const items = ofKind(data.items, kind);
  const { aOne, title } = PRICE_WORDS[kind];
  /** The prices and the ticks stand in the banks' tabs then. */
  const perBank = isPerBank(kind, data);
  const onHome = items.filter((item) => item.onHome).length;
  const order = useSaveLatest<string[]>((ids) => send(() => api.adminOrderPriceItems(kind, ids)), () => void refresh());

  function move(from: number, to: number) {
    const ids = moved(items, from, to).map(({ id }) => id);
    setMessage(null);
    setData((all) => ({
      ...all,
      items: all.items.map((item) => (item.kind === kind ? { ...item, position: ids.indexOf(item.id) + 1 } : item)),
    }));
    void order.push(ids);
  }

  return (
    <Section
      title={`${title} in the list`}
      action={<Button label="Add for outlets to fill" aria-label={`Add ${aOne} for outlets to fill`} variant="secondary" compact onPress={() => setEditing('new')} />}>
      {order.error && <Notice tone="error">The order could not be saved. {order.error}</Notice>}
      <Saved>{message ?? (order.saving ? 'Saving the order.' : order.saved ? 'Order saved.' : null)}</Saved>
      {!(perBank && items.length) && (
        <AppText variant="small">{items.length ? `${onHome} of ${MOST_ON_HOME} on the homepage.` : 'Nothing here yet.'}</AppText>
      )}
      <View>
        {items.map((item, index) => (
          <Row
            key={item.id}
            item={item}
            index={index}
            count={items.length}
            homeFull={onHome >= MOST_ON_HOME}
            perBank={perBank}
            work={work}
            onMove={move}
            onEdit={() => setEditing(item)}
            onType={() => setTyping(item)}
            onDelete={() => setDeleting(item)}
          />
        ))}
      </View>
      {editing && (
        <PriceItemForm
          kind={kind}
          item={editing === 'new' ? null : editing}
          homeFull={onHome - (editing !== 'new' && editing.onHome ? 1 : 0) >= MOST_ON_HOME}
          perBank={perBank}
          onClose={() => setEditing(null)}
          save={async (id, input) => {
            await work(() => api.adminSavePriceItem(id, input));
            setMessage(`${input.name} saved.`);
          }}
        />
      )}
      {typing && (
        <TypedPriceForm
          item={typing}
          banks={banksFor(kind, data)}
          onClose={() => setTyping(null)}
          save={async (price, words) => {
            await work(() => api.adminTypePrice(typing.id, price));
            setMessage(words);
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Remove this from the site?"
        message={(item) =>
          `${item.name} is removed with all its past prices. This cannot be undone. To only hide it, press Edit and switch off "Shown to visitors".`
        }
        confirmLabel="Remove"
        onDelete={async (item) => {
          await work(() => api.adminDeletePriceItem(item.id));
          setMessage(`${item.name} removed.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </Section>
  );
}

function priceWords({ kind, current, decimals }: PriceItem): string {
  if (!current) return 'No price yet';
  const value = formatNumber(current.value, decimals);
  const numbers =
    kind === 'currency'
      ? `Buying ${value}${current.selling === null ? '' : `, selling ${formatNumber(current.selling, decimals)}`}`
      : `${value}${current.changePercent === null ? '' : ` (${formatChange(current.changePercent)})`}`;
  return [numbers, formatDate(current.asOf), current.sourceName, current.sourceId === null && 'typed by hand'].filter(Boolean).join(' · ');
}

function Row({
  item,
  index,
  count,
  homeFull,
  perBank,
  work,
  onMove,
  onEdit,
  onType,
  onDelete,
}: Pick<PricePartProps, 'work'> & {
  item: PriceItem;
  index: number;
  count: number;
  homeFull: boolean;
  perBank: boolean;
  onMove: (from: number, to: number) => void;
  onEdit: () => void;
  onType: () => void;
  onDelete: () => void;
}) {
  const { id, name, onHome, visible, current, problem } = item;
  /** What the box was just changed to, until the server has answered. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const note = itemNote(item);

  async function tick(on: boolean) {
    if (wanted !== null) return;
    if (on && homeFull) return setError(HOME_IS_FULL);
    setWanted(on);
    setError(null);
    try {
      await work(() => api.adminSavePriceItem(id, { ...toItemInput(item), onHome: on }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setWanted(null);
  }

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.text}>
          <View style={styles.name}>
            <AppText variant="headlineSmall" level={3}>
              {name}
            </AppText>
            {!visible && <Tag>Hidden</Tag>}
          </View>
          {note ? <AppText variant="meta">{note}</AppText> : null}
          {!perBank && (
            <AppText variant="small" color={Colors.text}>
              {priceWords(item)}
            </AppText>
          )}
        </View>
        {!perBank && <TickBox label="On the homepage" name={name} value={wanted ?? onHome} onChange={(on) => void tick(on)} />}
        <View style={styles.actions}>
          {count > 1 && <MoveButtons name={name} index={index} count={count} onMove={onMove} />}
          {!perBank && (
            <Button label="Type a price" variant="secondary" compact aria-label={`Type a price for ${name}`} onPress={onType} />
          )}
          <Button label="Edit" variant="secondary" compact aria-label={`Edit ${name}`} onPress={onEdit} />
          <Button label="Remove" variant="ghost" compact aria-label={`Remove ${name}`} onPress={onDelete} />
        </View>
      </View>
      {problem && (
        <AppText variant="small" color={Colors.destructiveStrong}>
          {problem}
        </AppText>
      )}
      {!perBank && onHome && (!visible || !current) && (
        <AppText variant="small">
          {visible ? 'It appears on the homepage when it has a price.' : 'Hidden, so it is not on the homepage either.'}
        </AppText>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 12, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.lg, rowGap: Spacing.sm },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 230, minWidth: 0, gap: 3 },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, alignItems: 'center', gap: Spacing.sm },
});
