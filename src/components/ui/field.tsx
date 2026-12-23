import { useId, useSyncExternalStore, type ComponentProps } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';

import { AppText } from './text';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  error?: string | null;
  /** Height in lines for multiline fields. */
  lines?: number;
  ref?: ComponentProps<typeof TextInput>['ref'];
}

const never = () => () => {};

/**
 * An id for linking elements, or undefined in the server's HTML and while the browser takes that HTML over.
 * useId numbers a component by its place in the tree. The server's tree includes <html> and <body>, the browser's
 * starts inside them, so the two never agree on the same id.
 */
function useClientId(): string | undefined {
  const id = useId();
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  return hydrated ? id : undefined;
}

export function Field({ label, hint, error, lines, ...rest }: FieldProps) {
  const noteId = useClientId();
  const note = error || hint;
  // Web-only attributes that React Native's types leave out.
  const describe = { 'aria-describedby': note ? noteId : undefined, 'aria-invalid': error ? true : undefined };
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        aria-label={label}
        placeholderTextColor={Colors.muted}
        multiline={Boolean(lines)}
        {...rest}
        {...describe}
        style={[
          styles.input,
          lines ? { height: lines * 24 + 20, textAlignVertical: 'top' } : null,
          error ? styles.invalid : null,
        ]}
      />
      {note ? (
        <AppText
          variant="small"
          nativeID={noteId}
          role={error ? 'alert' : undefined}
          color={error ? Colors.destructiveStrong : undefined}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    minHeight: Layout.touch,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: Radius,
    paddingHorizontal: 12,
    paddingVertical: Spacing.sm + 2,
    // 16px keeps iOS browsers from zooming in on focus.
    fontSize: 16,
    lineHeight: 24,
    fontFamily: Fonts.regular,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  invalid: { borderColor: Colors.destructiveStrong },
});
