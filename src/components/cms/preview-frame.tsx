import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';

/** Shows something over the whole window as visitors will see it, with everything in it switched off. */
export function PreviewFrame({
  label,
  title,
  canPublish,
  onPublish,
  onClose,
  below,
  children,
}: {
  /** Names the window for screen readers. */
  label: string;
  title: string;
  canPublish: boolean;
  onPublish: () => void;
  onClose: () => void;
  /** Under the preview, and not part of it. */
  below?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const page = useRef<ComponentRef<typeof View>>(null);

  // A link would leave the preview, and the page under it. `inert` also covers the keyboard, which pointerEvents does not.
  useEffect(() => {
    const element = page.current as unknown as { setAttribute?: (name: string, value: string) => void } | null;
    element?.setAttribute?.('inert', '');
  }, []);

  return (
    <Modal visible animationType="none" aria-label={label} onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <View style={styles.text}>
            <AppText variant="label" color={Colors.primary}>
              {title}
            </AppText>
            <AppText variant="small" color={Colors.primary}>
              Visitors do not see this yet. Links and buttons are switched off here.
            </AppText>
          </View>
          <View style={styles.buttons}>
            <Button label="Back to editing" variant="secondary" compact onPress={onClose} />
            <Button label="Publish" compact disabled={!canPublish} onPress={onPublish} />
          </View>
        </View>
        <ScrollView style={styles.scroll}>
          <View ref={page} style={styles.page}>
            {children}
          </View>
          {below}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    backgroundColor: Colors.accent,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 240 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  scroll: { flex: 1 },
  page: { width: '100%' },
});
