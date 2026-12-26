import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BankTabs, paneProps } from '@/components/bank-tabs';
import { columnWidth } from '@/components/price-parts';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { formatDate, formatNumber } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { api } from '@/lib/api';
import type { PriceItem, PriceSource } from '@/lib/types';

import { Saved } from './bits';
import { Section } from './page';
import { HOME_IS_FULL } from './price-item-fields';
import { bankName, isFresh, MOST_ON_HOME, ofKind, withHomeItems } from './price-rules';
import type { PricePartProps } from './price-types';
import { TickBox } from './tick-box';
import { TypedPriceForm } from './typed-price-form';
import { useSaveLatest } from './use-save-latest';

/** What each bank says about every currency, and which of them it shows on the homepage. */
export function BankCurrencies({ kind, data, work, send, setData, refresh }: PricePartProps) {
  const [bankId, setBankId] = useState<string | null>(null);
  const [typing, setTyping] = useState<{ item: PriceItem; bank: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const banks = ofKind(data.sources, kind);
  const items = ofKind(data.items, kind);
  const chosen = Math.max(0, banks.findIndex(({ id }) => id === bankId));
  if (!items.length) return null;
  return (
    <Section title="Currencies by bank">
      <Saved>{message}</Saved>
      <View style={styles.card}>
        <BankTabs
          names={banks.map(bankName)}
          chosen={chosen}
          onChoose={(index) => {
            setBankId(banks[index].id);
            setMessage(null);
          }}
        />
        {/* All of them stay, so that a choice that is on its way is also finished when another bank is opened. */}
        {banks.map((bank, index) => (
          <View key={bank.id} {...paneProps(index)} style={index !== chosen && styles.away}>
            <Bank
              bank={bank}
              items={items}
              open={index === chosen}
              save={(itemIds) => send(() => api.adminSetBankItems(bank.id, itemIds))}
              onPicked={(itemIds) => {
                setMessage(null);
                setData((all) => withHomeItems(all, bank.id, itemIds));
              }}
              refresh={refresh}
              onType={(item) => setTyping({ item, bank: bank.id })}
            />
          </View>
        ))}
      </View>
      {typing && (
        <TypedPriceForm
          item={typing.item}
          banks={banks}
          bank={typing.bank}
          onClose={() => setTyping(null)}
          save={async (price, words) => {
            await work(() => api.adminTypePrice(typing.item.id, price));
            setMessage(words);
          }}
        />
      )}
    </Section>
  );
}

/** Says in a few words what is special about a price. */
function noteOf({ visible }: PriceItem, bank: PriceSource, price: NonNullable<PriceItem['latest']>[number] | undefined, now: number): string {
  return [
    !visible && 'Hidden from visitors',
    price && (price.typed ?? !bank.url) && 'Typed by hand',
    price && !isFresh(price.asOf, now) && 'Too old to show',
  ]
    .filter(Boolean)
    .join(' · ');
}

function Bank({
  bank,
  items,
  open,
  save,
  onPicked,
  refresh,
  onType,
}: {
  bank: PriceSource;
  items: PriceItem[];
  open: boolean;
  save: (itemIds: string[]) => Promise<void>;
  /** Shows the choice before the server has it. */
  onPicked: (itemIds: string[]) => void;
  refresh: () => Promise<void>;
  onType: (item: PriceItem) => void;
}) {
  const phone = useBreakpoint() === 'phone';
  const [now] = useState(() => Date.now());
  const [full, setFull] = useState(false);
  const picks = useSaveLatest<string[]>(save, () => void refresh());
  const picked = bank.homeItems ?? [];
  if (!open) return null;

  function tick(id: string, on: boolean) {
    if (on === picked.includes(id)) return;
    if (on && picked.length >= MOST_ON_HOME) return setFull(true);
    setFull(false);
    const next = items.map((item) => item.id).filter((one) => (one === id ? on : picked.includes(one)));
    onPicked(next);
    void picks.push(next);
  }

  const name = bankName(bank);
  const rows = items.map((item) => {
    const price = item.latest?.find(({ sourceId }) => sourceId === bank.id);
    const number = (value: number | null) => (value === null ? '-' : formatNumber(value, item.decimals));
    return {
      item,
      numbers: price ? [number(price.value), number(price.selling)] : null,
      day: price ? formatDate(price.asOf) : '',
      note: noteOf(item, bank, price, now),
    };
  });
  const widths = [0, 1].map((n) => ({ width: Math.max(columnWidth(rows.map(({ numbers }) => numbers?.[n] ?? '')), 64) }));
  const state = !bank.enabled ? 'Switched off, so visitors do not see this bank.' : !bank.onHome ? 'This bank is not on the homepage.' : null;

  const box = (item: PriceItem) => (
    <TickBox
      label="On the homepage"
      hideLabel={!phone}
      name={`${item.name}, ${name}`}
      value={picked.includes(item.id)}
      onChange={(on) => tick(item.id, on)}
    />
  );
  const type = (item: PriceItem) => (
    <Button label="Type a price" variant="secondary" compact aria-label={`Type a price for ${item.name} at ${name}`} onPress={() => onType(item)} />
  );
  const title = ({ item, note }: (typeof rows)[number]) => (
    <>
      <AppText variant="label">
        {item.name}
        {item.code ? <AppText variant="meta">{`  ${item.code}`}</AppText> : null}
      </AppText>
      {note ? <AppText variant="meta">{note}</AppText> : null}
    </>
  );

  return (
    <View style={styles.bank}>
      <View style={styles.top}>
        <AppText variant="small">
          {picked.length} of {MOST_ON_HOME} {state ? 'chosen' : 'on the homepage'}.{state ? ` ${state}` : ''}
        </AppText>
        <Saved>{picks.saving ? 'Saving.' : picks.saved ? 'Saved.' : null}</Saved>
        {full && <Notice tone="error">{HOME_IS_FULL}</Notice>}
        {picks.error && <Notice tone="error">The choice could not be saved. {picks.error}</Notice>}
      </View>
      {phone ? (
        <View role="list">
          {rows.map((row) => (
            <View key={row.item.id} role="listitem" style={styles.block}>
              {title(row)}
              <AppText variant="small" color={Colors.text} style={styles.numbers}>
                {row.numbers ? `Buying ${row.numbers[0]} · Selling ${row.numbers[1]}` : 'No price'}
              </AppText>
              {row.day ? <AppText variant="meta">{row.day}</AppText> : null}
              <View style={styles.actions}>
                {box(row.item)}
                {type(row.item)}
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View role="table" aria-label={`Currencies at ${name}`}>
          <View role="row" style={[styles.row, styles.head]}>
            <AppText role={'columnheader' as 'cell'} variant="small" style={styles.tick}>
              On the homepage
            </AppText>
            <AppText role={'columnheader' as 'cell'} variant="small" style={styles.name}>
              Currency
            </AppText>
            {['Buying', 'Selling'].map((column, n) => (
              <AppText key={column} role={'columnheader' as 'cell'} variant="small" style={[styles.number, widths[n]]}>
                {column}
              </AppText>
            ))}
            <AppText role={'columnheader' as 'cell'} variant="small" style={styles.day}>
              Day
            </AppText>
            <View role={'columnheader' as 'cell'} aria-label="Type a price" style={styles.type} />
          </View>
          {rows.map((row) => (
            <View key={row.item.id} role="row" style={styles.row}>
              <View role="cell" style={styles.tick}>
                {box(row.item)}
              </View>
              <View role="cell" style={styles.name}>
                {title(row)}
              </View>
              {[0, 1].map((n) => (
                <AppText key={n} role="cell" variant={row.numbers ? 'label' : 'small'} style={[styles.number, widths[n]]}>
                  {row.numbers ? row.numbers[n] : n === 0 ? 'No price' : ''}
                </AppText>
              ))}
              <AppText role="cell" variant="small" style={styles.day}>
                {row.day}
              </AppText>
              <View role="cell" style={styles.type}>
                {type(row.item)}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: Colors.border },
  away: { display: 'none' },
  bank: { paddingHorizontal: Spacing.md, paddingTop: 12, paddingBottom: 4 },
  top: { gap: Spacing.sm, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 4, borderTopWidth: 1, borderTopColor: Colors.border },
  head: { borderTopWidth: 0, paddingVertical: 8 },
  tick: { width: 116 },
  name: { flex: 1, minWidth: 0, gap: 2 },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  day: { width: 96, textAlign: 'right' },
  type: { width: 128, alignItems: 'flex-end' },
  block: { gap: 3, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.border },
  numbers: { fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: Spacing.sm },
});
