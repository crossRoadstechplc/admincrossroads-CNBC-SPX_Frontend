import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';

import { MoveButtons } from './bits';

/** One chosen item, with a place for its picture, tags, a warning and buttons. */
export function ChosenRow({
  title,
  note,
  picture,
  tags,
  warning,
  actions,
  children,
}: {
  title: string;
  note?: string;
  picture?: ReactNode;
  tags?: ReactNode;
  warning?: string | null;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        {picture && <View style={styles.picture}>{picture}</View>}
        <View style={styles.text}>
          <AppText variant="headlineSmall" numberOfLines={2}>
            {title}
          </AppText>
          {note && <AppText variant="meta">{note}</AppText>}
          {tags && <View style={styles.tags}>{tags}</View>}
          {warning && (
            <AppText variant="small" color={Colors.destructiveStrong}>
              {warning}
            </AppText>
          )}
        </View>
        {actions && <View style={styles.actions}>{actions}</View>}
      </View>
      {children}
    </View>
  );
}

/** The move and remove buttons of a chosen item in a list. */
export function ChosenActions({
  name,
  index,
  count,
  disabled,
  onMove,
  onRemove,
}: {
  name: string;
  index: number;
  count: number;
  disabled?: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  return (
    <>
      {count > 1 && <MoveButtons name={name} index={index} count={count} disabled={disabled} onMove={onMove} />}
      <Button label="Remove" variant="ghost" compact aria-label={`Remove: ${name}`} disabled={disabled} onPress={onRemove} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 12, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  picture: { width: 104 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 170, minWidth: 0, gap: 3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
