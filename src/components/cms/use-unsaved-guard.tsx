import { useIsFocused, usePreventRemove } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { unsaved } from '@/hooks/unsaved';

/**
 * Asks before unsaved changes are lost, whichever way the person leaves. Render `dialog` in the screen, and call
 * `release` right before leaving on purpose, such as after saving.
 */
export function useUnsavedGuard(
  dirty: boolean,
  message = 'Your changes have not been saved.',
): { dialog: ReactNode; release: () => void } {
  const [released, setReleased] = useState(false);
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  const focused = useIsFocused();
  const active = dirty && !released;
  const disablePrevention = usePreventRemove(active, ({ repeat }) => setLeave({ go: repeat }));

  useEffect(() => {
    if (!active || !focused) return;
    const ask = (go: () => void) => setLeave({ go });
    unsaved.ask = ask;
    return () => {
      if (unsaved.ask === ask) unsaved.ask = null;
    };
  }, [active, focused]);

  function release() {
    setReleased(true);
    unsaved.ask = null;
    disablePrevention();
  }

  return {
    release,
    dialog: (
      <Dialog
        open={leave !== null}
        title="Discard your changes?"
        message={message}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        danger
        onConfirm={() => {
          const go = leave?.go;
          setLeave(null);
          release();
          go?.();
        }}
        onClose={() => setLeave(null)}
      />
    ),
  };
}
