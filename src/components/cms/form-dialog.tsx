import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Dialog } from '@/components/ui/dialog';
import { errorMessage } from '@/hooks/errors';
import { Spacing } from '@/constants/theme';

/**
 * A short form in a dialog. `save` returns false when something in the form has to be corrected first; a refused save
 * shows the reason and keeps what was typed. Mount it only while it is open.
 */
export function FormDialog({
  title,
  dirty,
  confirmLabel = 'Save',
  save,
  onClose,
  children,
}: {
  title: string;
  confirmLabel?: string;
  dirty: boolean;
  save: () => Promise<boolean>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function confirm() {
    if (asking) return onClose();
    setBusy(true);
    setError(null);
    try {
      if (await save()) onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <Dialog
      open
      title={asking ? 'Discard your changes?' : title}
      message={asking ? 'Your changes have not been saved.' : undefined}
      confirmLabel={asking ? 'Discard' : confirmLabel}
      cancelLabel={asking ? 'Keep editing' : 'Cancel'}
      danger={asking}
      busy={busy}
      error={asking ? null : error}
      onConfirm={() => void confirm()}
      onClose={() => (asking ? setAsking(false) : dirty ? setAsking(true) : onClose())}>
      <View style={[styles.form, asking && styles.hidden]}>{children}</View>
    </Dialog>
  );
}

const styles = StyleSheet.create({ form: { gap: Spacing.md }, hidden: { display: 'none' } });
