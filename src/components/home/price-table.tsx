import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import type { PricedItem, PriceKind } from '@/lib/types';

import { Change } from '../figures';
import { columnWidth, groupSource, itemNote, PRICE_GROUPS, priceTexts } from '../price-parts';
import { AppText } from '../ui/text';

/** Room for the numbers of all these items, so that they stand under each other. */
export const numberWidths = (kind: PriceKind, items: readonly PricedItem[]) =>
  [0, 1].map((n) => ({
    width: Math.max(columnWidth(items.map((item) => priceTexts(item, item.price)[n]), n === 1 && kind !== 'currency' ? 22 : 0), 58),
  }));

/** The rows of one card on the homepage. */
export function PriceTable({
  kind,
  label,
  items,
  widths = numberWidths(kind, items),
}: {
  kind: PriceKind;
  label: string;
  items: PricedItem[];
  widths?: { width: number }[];
}) {
  const { item: itemTitle, columns } = PRICE_GROUPS[kind];
  const newest = groupSource(items).day;
  return (
    <View role="table" aria-label={label} style={styles.table}>
      <View role="row" style={[styles.row, styles.rowHead]}>
        <AppText role={'columnheader' as 'cell'} variant="small" style={[styles.name, styles.note]}>
          {itemTitle}
        </AppText>
        {columns.map((column, n) => (
          <AppText key={column} role={'columnheader' as 'cell'} variant="small" style={[styles.number, styles.note, widths[n]]}>
            {column}
          </AppText>
        ))}
      </View>
      {items.map((item) => {
        const texts = priceTexts(item, item.price);
        const day = formatDate(item.price.asOf);
        // One day stands under the table. A price from another day says so itself.
        const note = [itemNote(item), day !== newest && day].filter(Boolean).join(' · ');
        return (
          <View key={item.id} role="row" style={styles.row}>
            <View role="cell" style={styles.name}>
              <AppText variant="label" style={styles.big}>
                {item.name}
              </AppText>
              {note ? (
                <AppText variant="small" style={styles.note}>
                  {note}
                </AppText>
              ) : null}
            </View>
            <AppText role="cell" variant="label" style={[styles.number, styles.big, widths[0]]}>
              {texts[0]}
            </AppText>
            <View role="cell" style={[styles.second, widths[1]]}>
              {kind !== 'currency' && item.price.changePercent !== null ? (
                <Change percent={item.price.changePercent} />
              ) : (
                <AppText style={[styles.number, styles.big]}>{texts[1]}</AppText>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, lineHeight: 18 },
  table: { marginTop: 6, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: Colors.border },
  rowHead: { borderBottomColor: Colors.inputBorder },
  name: { flex: 1, minWidth: 0 },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  second: { alignItems: 'flex-end' },
  big: { fontSize: 15, lineHeight: 22 },
});
