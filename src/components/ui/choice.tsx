import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './button';

/** A row of on/off buttons where exactly one is chosen. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View role="group" aria-label={label} style={styles.row}>
      {options.map((option) => (
        <Button
          key={option.value}
          label={option.label}
          variant={option.value === value ? 'primary' : 'secondary'}
          pressed={option.value === value}
          disabled={disabled}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm } });
