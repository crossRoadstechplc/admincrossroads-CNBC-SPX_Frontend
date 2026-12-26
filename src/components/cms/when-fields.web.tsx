import type { CSSProperties } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';

import type { WhenProps } from './when-types';

/** The browser's own date and time pickers. */
export function WhenFields({ date, time, onChange, error }: WhenProps) {
  const input: CSSProperties = {
    height: Layout.touch,
    width: '100%',
    boxSizing: 'border-box',
    padding: '0 10px',
    border: `1px solid ${error ? Colors.destructiveStrong : Colors.inputBorder}`,
    borderRadius: Radius,
    font: `16px ${Fonts.regular}, sans-serif`,
    color: Colors.text,
    backgroundColor: Colors.background,
  };
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <View style={styles.part}>
          <AppText variant="label">Date</AppText>
          <input
            type="date"
            aria-label="Date"
            aria-invalid={error ? true : undefined}
            value={date}
            onChange={(event) => onChange(event.currentTarget.value, time ?? '')}
            style={input}
          />
        </View>
        {time !== undefined && (
          <View style={styles.part}>
            <AppText variant="label">Time</AppText>
            <input
              type="time"
              aria-label="Time"
              aria-invalid={error ? true : undefined}
              value={time}
              onChange={(event) => onChange(date, event.currentTarget.value)}
              style={input}
            />
          </View>
        )}
      </View>
      {error && (
        <AppText variant="small" role="alert" color={Colors.destructiveStrong}>
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  part: { flexGrow: 1, flexBasis: 140, maxWidth: 200, gap: 6 },
});
