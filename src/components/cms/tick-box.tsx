import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { Colors, Layout, Radius } from '@/constants/theme';

/** A box to tick, with its meaning beside it. */
export function TickBox({
  label,
  hideLabel,
  name,
  value,
  onChange,
}: {
  label: string;
  /** For a column that is headed with it. Screen readers still hear it. */
  hideLabel?: boolean;
  /** For screen readers where several boxes share a label. */
  name: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  // React Native Web presses a checkbox with Enter only. Everywhere else on the web the space bar does it.
  const keys = {
    onKeyDown: (event: { key: string; repeat?: boolean; preventDefault(): void }) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) onChange(!value);
    },
  } as object;
  return (
    <Pressable role="checkbox" aria-checked={value} aria-label={`${label}: ${name}`} {...keys} onPress={() => onChange(!value)} style={[styles.row, hideLabel && styles.alone]}>
      <View style={[styles.box, value && styles.on]}>{value && <View style={styles.tick} />}</View>
      {!hideLabel && <AppText variant="label">{label}</AppText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: Layout.touch, flexDirection: 'row', alignItems: 'center', gap: 10 },
  // As wide as a finger needs.
  alone: { minWidth: Layout.touch, alignSelf: 'flex-start' },
  box: {
    width: 22,
    height: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: Radius,
    backgroundColor: Colors.background,
  },
  on: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tick: {
    width: 7,
    height: 13,
    marginTop: 1,
    borderColor: Colors.onPrimary,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    transform: [{ rotate: '45deg' }],
  },
});
