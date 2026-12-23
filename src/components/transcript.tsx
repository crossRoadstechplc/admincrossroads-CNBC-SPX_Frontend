import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Layout, Spacing } from '@/constants/theme';

import { Icon } from './ui/icon';
import { SectionRule } from './ui/section-title';
import { AppText } from './ui/text';

export function Transcript({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <SectionRule />
      <Pressable role="button" aria-expanded={open} style={styles.toggle} onPress={() => setOpen(!open)}>
        <AppText variant="heading">Transcript</AppText>
        <Icon name="chevron" color={Colors.primary} flipped={open} />
      </Pressable>
      {open && <AppText style={styles.text}>{text}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minHeight: Layout.touch,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  text: { paddingTop: Spacing.sm },
});
