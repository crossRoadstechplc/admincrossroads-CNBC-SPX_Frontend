import { useEffect, useRef, type ComponentRef } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeBlocks } from '@/components/home/home-blocks';
import { Button } from '@/components/ui/button';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import type { Homepage } from '@/lib/types';

/** The saved draft, drawn by the same code as the real homepage and as wide as visitors see it. */
export function HomepagePreview({
  homepage,
  canPublish,
  onPublish,
  onClose,
}: {
  homepage: Homepage;
  canPublish: boolean;
  onPublish: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const page = useRef<ComponentRef<typeof View>>(null);

  // A link would leave the preview, and the page under it. `inert` also covers the keyboard, which pointerEvents does not.
  useEffect(() => {
    const element = page.current as unknown as { setAttribute?: (name: string, value: string) => void } | null;
    element?.setAttribute?.('inert', '');
  }, []);

  return (
    <Modal visible animationType="none" aria-label="Preview of the homepage" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <View style={styles.text}>
            <AppText variant="label" color={Colors.primary}>
              Preview of your draft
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
            {homepage.blocks.length === 0 ? (
              <StateBlock title="Every part is hidden" message="Visitors would see an empty page." />
            ) : (
              <HomeBlocks home={homepage} />
            )}
          </View>
          {!homepage.stage && homepage.blocks.includes('stage') && <Notice>There is no public video for the stage yet.</Notice>}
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
