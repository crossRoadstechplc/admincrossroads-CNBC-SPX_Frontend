import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Radius } from '@/constants/theme';

import type { SelectProps } from './select-types';

/** The browser's own list, which works with the keyboard and on phones without any help. */
export function Select<T extends string>({ label, hideLabel, options, value, onChange, error, disabled }: SelectProps<T>) {
  return (
    <View style={styles.field}>
      {!hideLabel && <AppText variant="label">{label}</AppText>}
      <select
        aria-label={error ? `${label}. ${error}` : label}
        aria-invalid={error ? true : undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value as T)}
        style={{
          height: Layout.touch,
          width: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          padding: '0 10px',
          border: `1px solid ${error ? Colors.destructiveStrong : Colors.inputBorder}`,
          borderRadius: Radius,
          // 16px keeps iOS browsers from zooming in on focus.
          font: `16px ${Fonts.regular}, sans-serif`,
          color: Colors.text,
          backgroundColor: Colors.background,
          opacity: disabled ? 0.55 : 1,
        }}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <AppText variant="small" role="alert" color={Colors.destructiveStrong}>
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: 6 } });
