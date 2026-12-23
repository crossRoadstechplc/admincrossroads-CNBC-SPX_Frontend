import { StyleSheet } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

import { AppText } from './text';

/** Marks temporary content on cards and in lists. */
export function SampleTag({ onNavy }: { onNavy?: boolean }) {
  return (
    <AppText
      variant="meta"
      color={onNavy ? Colors.onPrimary : Colors.text}
      style={[styles.tag, onNavy && styles.onNavy]}>
      Sample
    </AppText>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    fontFamily: Fonts.semibold,
    lineHeight: 14,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  onNavy: { borderColor: Colors.mutedOnPrimary },
});
