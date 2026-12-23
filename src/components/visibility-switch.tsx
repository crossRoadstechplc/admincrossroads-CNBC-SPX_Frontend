import { StyleSheet, Switch, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { AppText } from './ui/text';

export function VisibilitySwitch({
  isPublic,
  label,
  disabled,
  onChange,
}: {
  isPublic: boolean;
  label: string;
  disabled?: boolean;
  onChange: (isPublic: boolean) => void;
}) {
  // Web-only prop of React Native Web: the thumb colour while on.
  const webOnly = { activeThumbColor: Colors.background };
  return (
    <View style={styles.row}>
      <Switch
        {...webOnly}
        aria-label={label}
        value={isPublic}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: Colors.inputBorder, true: Colors.primary }}
        thumbColor={Colors.background}
      />
      <AppText variant="label" style={styles.text}>
        {isPublic ? 'Public' : 'Private'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  text: { minWidth: 52 },
});
