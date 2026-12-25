import type { Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { TextLink } from '@/components/legal';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate, formatNumber, plural } from '@/hooks/format';
import { api } from '@/lib/api';
import type { HeldPrice, PriceItem } from '@/lib/types';

import { Saved } from './bits';
import { ofKind, PRICE_WORDS, stepWords } from './price-rules';
import type { PricePartProps } from './price-types';

/** New prices that a person looks at before visitors see them. */
export function HeldPrices({ kind, data, work }: PricePartProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const box = useRef<ComponentRef<typeof View>>(null);
  const rows = ofKind(data.items, kind).flatMap((item) => item.held.map((held) => ({ item, held })));

  async function decide(id: string, ids: string[], publish: boolean, text: string) {
    if (busy) return;
    setBusy(id);
    setError(null);
    setMessage(null);
    try {
      await work(() => (publish ? api.adminApprovePrices(ids) : api.adminRejectPrices(ids)));
      setMessage(text);
      // The pressed button is gone with its row.
      box.current?.focus();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(null);
  }

  return (
    <View ref={box} tabIndex={-1} role="region" aria-label="Prices to check" style={[styles.box, !rows.length && !message && !error && styles.none]}>
      {rows.length > 0 && (
        <View style={styles.top}>
          <View style={styles.title}>
            <AppText variant="heading" level={2}>
              {plural(rows.length, 'price')} to check
            </AppText>
            <AppText variant="small">Visitors do not see these yet. Compare each number with the outlet before you publish it.</AppText>
          </View>
          {rows.length > 1 && (
            <Button
              label="Publish all"
              aria-label={`Publish all ${rows.length} prices`}
              loading={busy === 'all'}
              disabled={busy !== null}
              onPress={() => void decide('all', rows.map(({ held }) => held.id), true, `${rows.length} prices published.`)}
            />
          )}
        </View>
      )}
      <Saved>{message}</Saved>
      {error && <Notice tone="error">{error}</Notice>}
      {rows.map(({ item, held }) => (
        <Row
          key={held.id}
          item={item}
          held={held}
          busy={busy}
          onDecide={(publish) =>
            void decide(held.id, [held.id], publish, publish ? `The price of ${item.name} is published.` : `The new price of ${item.name} is not used.`)
          }
        />
      ))}
    </View>
  );
}

function Row({
  item,
  held,
  busy,
  onDecide,
}: {
  item: PriceItem;
  held: HeldPrice;
  busy: string | null;
  onDecide: (publish: boolean) => void;
}) {
  const { kind, name, decimals, unit } = item;
  const number = (value: number) => formatNumber(value, decimals);
  const step = stepWords(held.value, held.previous);
  const reason =
    held.reason === 'first' ? 'This is the first price from this outlet.' : step ? `This is ${step} than the last price.` : 'This is far from the last price.';
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="headlineSmall" level={3}>
          {name}
        </AppText>
        <AppText>
          {held.previous === null ? '' : `Old: ${number(held.previous)}. `}
          <AppText variant="label">
            New: {number(held.value)}
            {kind === 'commodity' && unit ? ` ${unit}` : ''}
          </AppText>
          {held.selling === null ? '' : `, selling ${number(held.selling)}`}
        </AppText>
        <AppText variant="small" color={Colors.text}>
          {reason}
        </AppText>
        <AppText variant="small">
          {formatDate(held.asOf)} ·{' '}
          {held.sourceUrl?.startsWith('https://') ? <TextLink href={held.sourceUrl as Href}>{held.sourceName}</TextLink> : held.sourceName}
        </AppText>
      </View>
      <View style={styles.actions}>
        <Button
          label="Publish"
          compact
          aria-label={`Publish ${PRICE_WORDS[kind].value.toLowerCase()} ${number(held.value)} for ${name} from ${held.sourceName}`}
          loading={busy === held.id}
          disabled={busy !== null}
          onPress={() => onDecide(true)}
        />
        <Button
          label="Do not use"
          variant="secondary"
          compact
          aria-label={`Do not use ${number(held.value)} for ${name} from ${held.sourceName}`}
          disabled={busy !== null}
          onPress={() => onDecide(false)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.sm },
  // Leaves no gap while there is nothing to check.
  none: { position: 'absolute' },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  title: { flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 4 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.lg,
    rowGap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    padding: 12,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 230, minWidth: 0, gap: 3 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
