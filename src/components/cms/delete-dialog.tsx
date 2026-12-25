import { useState } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { errorMessage } from '@/hooks/errors';

/** Asks before something is deleted, and stays open with the reason if that fails. */
export function DeleteDialog<T>({
  item,
  title,
  message,
  confirmLabel = 'Delete',
  onDelete,
  onClose,
}: {
  /** Open while there is one. */
  item: T | null;
  title: string;
  message: (item: T) => string;
  confirmLabel?: string;
  /** Resolves once the server has confirmed it. */
  onDelete: (item: T) => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (item === null) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete(item);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <Dialog
      open={item !== null}
      title={title}
      message={item === null ? undefined : message(item)}
      confirmLabel={confirmLabel}
      danger
      busy={busy}
      error={error}
      onConfirm={() => void confirm()}
      onClose={() => {
        setError(null);
        onClose();
      }}
    />
  );
}
