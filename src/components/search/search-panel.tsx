import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Layout } from '@/constants/theme';
import { useBreakpoint, useShortWindow } from '@/hooks/use-breakpoint';

import { SearchBox } from './search-box';
import type { Go } from './search-hit';

export interface SearchPanelProps {
  go: Go;
  /** The words from the last time on this page. */
  initial: string;
  /** Told about every change, to have the words again the next time. */
  onText: (text: string) => void;
  onClose: () => void;
}

/** The search over the page, below the header. The page behind it stays as it is. */
export function SearchPanel({ go, initial, onText, onClose }: SearchPanelProps) {
  const phone = useBreakpoint() === 'phone';
  const short = useShortWindow();
  const insets = useSafeAreaInsets();
  // On a low window, such as a phone held sideways, the header would leave no room.
  const top = insets.top + (short ? 0 : phone ? Layout.mastheadPhone + 4 : Layout.masthead + Layout.touch);
  const back = <Pressable aria-hidden tabIndex={-1} style={StyleSheet.absoluteFill} onPress={onClose} />;
  return (
    <Modal visible transparent animationType="none" aria-label="Search" onRequestClose={onClose}>
      <View style={[styles.all, { paddingTop: top }]}>
        {back}
        <View style={[styles.stage, !phone && !short && styles.stageWide]}>
          {!phone && back}
          <View style={[styles.panel, phone && styles.panelPhone]}>
            <SearchBox autoFocus initial={initial} go={go} onText={onText} onClose={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  stage: { flex: 1, minHeight: 0, backgroundColor: Colors.overlay },
  stageWide: { padding: 14 },
  panel: {
    width: '100%',
    maxWidth: Layout.reading,
    maxHeight: '100%',
    alignSelf: 'center',
    backgroundColor: Colors.background,
    borderTopWidth: 4,
    borderTopColor: Colors.accent,
    ...(Platform.OS === 'web' && { boxShadow: '0 14px 40px rgba(2, 8, 23, 0.4)' }),
  },
  panelPhone: { flex: 1 },
});
