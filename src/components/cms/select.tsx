import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { Colors, Radius, Spacing } from '@/constants/theme';

import type { SelectProps } from './select-types';

/** Android and iOS: a button that opens the list of choices. */
export function Select<T extends string>({ label, hideLabel, options, value, onChange, error, disabled }: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);
  return (
    <View style={styles.field}>
      {!hideLabel && <AppText variant="label">{label}</AppText>}
      <Button
        label={chosen?.label ?? label}
        aria-label={`${label}: ${chosen?.label ?? 'nothing chosen'}`}
        variant="secondary"
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {error && (
        <AppText variant="small" role="alert" color={Colors.destructiveStrong}>
          {error}
        </AppText>
      )}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <ScrollView style={styles.card} contentContainerStyle={styles.list}>
            <AppText variant="heading" level={2}>
              {label}
            </AppText>
            {options.map((option) => (
              <Button
                key={option.value}
                label={option.label}
                variant={option.value === value ? 'primary' : 'secondary'}
                pressed={option.value === value}
                onPress={() => {
                  setOpen(false);
                  onChange(option.value);
                }}
              />
            ))}
            <Button label="Close" variant="ghost" onPress={() => setOpen(false)} />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  overlay: { flex: 1, justifyContent: 'center', padding: Spacing.md, backgroundColor: Colors.overlay },
  card: { flexGrow: 0, maxHeight: '80%', backgroundColor: Colors.background, borderRadius: Radius },
  list: { padding: Spacing.md, gap: Spacing.sm },
});
