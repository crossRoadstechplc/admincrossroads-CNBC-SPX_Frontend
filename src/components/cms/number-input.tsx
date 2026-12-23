import type { ComponentProps } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { Colors, Fonts, Layout, Radius } from '@/constants/theme';

/** A box for one number in a table, where the row and column already say what it is. */
export function NumberInput({
  label,
  invalid,
  ...rest
}: Omit<TextInputProps, 'style'> & {
  /** Read out by screen readers. */
  label: string;
  invalid?: boolean;
  ref?: ComponentProps<typeof TextInput>['ref'];
}) {
  // Web-only attribute that React Native's types leave out.
  const attributes = { 'aria-invalid': invalid || undefined };
  return (
    <TextInput
      aria-label={label}
      inputMode="decimal"
      autoCorrect={false}
      autoCapitalize="none"
      placeholderTextColor={Colors.muted}
      {...rest}
      {...attributes}
      style={[styles.input, invalid && styles.invalid]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    width: '100%',
    minHeight: Layout.touch,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: Radius,
    paddingHorizontal: 12,
    // 16px keeps iOS browsers from zooming in on focus.
    fontSize: 16,
    fontFamily: Fonts.regular,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  invalid: { borderColor: Colors.destructiveStrong, borderWidth: 2 },
});
