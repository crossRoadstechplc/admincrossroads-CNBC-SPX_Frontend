import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { Button } from './button';
import { Notice } from './notice';
import { SectionTitle } from './section-title';
import { AppText } from './text';

/** Confirmation dialog. React Native's Alert does nothing on the web, so both use this. */
export function Dialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger,
  busy,
  error,
  confirmDisabled,
  onConfirm,
  onClose,
  onClosed,
  children,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** Once it is gone from the screen. For moving the focus when the button that opened it is gone too. */
  onClosed?: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      aria-label={title}
      onRequestClose={busy ? undefined : onClose}
      onDismiss={onClosed}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content}>
            <SectionTitle>{title}</SectionTitle>
            {message && <AppText>{message}</AppText>}
            {children}
            {error && <Notice tone="error">{error}</Notice>}
            <View style={styles.actions}>
              <Button label={cancelLabel} variant="secondary" disabled={busy} onPress={onClose} />
              <Button
                label={confirmLabel}
                variant={danger ? 'danger' : 'primary'}
                loading={busy}
                disabled={confirmDisabled}
                onPress={onConfirm}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '100%',
    backgroundColor: Colors.background,
    borderRadius: Radius,
    overflow: 'hidden',
  },
  content: { padding: Spacing.md, paddingTop: 0, gap: Spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: Spacing.sm },
});
