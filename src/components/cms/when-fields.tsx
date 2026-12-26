import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/ui/field';
import { Spacing } from '@/constants/theme';

import type { WhenProps } from './when-types';

/** Android and iOS: the date and time as text. */
export function WhenFields({ date, time, onChange, error }: WhenProps) {
  return (
    <View style={styles.row}>
      <View style={styles.part}>
        <Field label="Date" placeholder="2026-12-31" value={date} onChangeText={(next) => onChange(next, time ?? '')} error={error} />
      </View>
      {time !== undefined && (
        <View style={styles.part}>
          <Field label="Time" placeholder="17:00" value={time} onChangeText={(next) => onChange(date, next)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  part: { flexGrow: 1, flexBasis: 140, maxWidth: 220 },
});
