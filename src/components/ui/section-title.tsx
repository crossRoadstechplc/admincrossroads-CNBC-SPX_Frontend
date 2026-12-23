import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { AppText } from './text';

/** The thick navy rule with a short amber segment that opens every section. */
export function SectionRule() {
  return (
    <View style={styles.rule}>
      <View style={styles.accent} />
    </View>
  );
}

/** Section heading under its rule. `level={1}` is the larger page heading. */
export function SectionTitle({
  level = 2,
  children,
  action,
}: {
  level?: 1 | 2;
  children: ReactNode;
  /** Shown at the right, such as buttons for the page. */
  action?: ReactNode;
}) {
  return (
    <View>
      <SectionRule />
      <View style={styles.row}>
        <AppText
          variant={level === 1 ? 'titleSmall' : 'heading'}
          level={level}
          color={Colors.primary}
          style={styles.text}>
          {children}
        </AppText>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rule: { height: 4, backgroundColor: Colors.primary },
  accent: { width: 48, height: 4, backgroundColor: Colors.accent },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.md,
    rowGap: Spacing.sm,
    paddingTop: 10,
  },
  text: { flexShrink: 1 },
});
