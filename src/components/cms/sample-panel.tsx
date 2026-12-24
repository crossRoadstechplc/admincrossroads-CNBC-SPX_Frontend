import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { AppText } from '@/components/ui/text';
import { errorMessage } from '@/hooks/errors';
import { plural } from '@/hooks/format';
import { api } from '@/lib/api';

import { Toggle } from './bits';
import { Panel } from './panel';

/** Says how much temporary content there is, and removes all of it at once when the real content is ready. */
export function SamplePanel({ count, onDeleted }: { count: number; onDeleted: (deleted: number) => void }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setSure(false);
    setError(null);
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const { deleted } = await api.adminDeleteSamples();
      close();
      onDeleted(deleted);
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <Panel
      name="samples"
      title="Sample content"
      status={count > 0 ? `${plural(count, 'sample')} on the site` : 'No samples left'}>
      <AppText variant="small">Temporary articles, writers, words and market figures, marked Sample on the site.</AppText>
      {count > 0 && (
        <>
          <AppText variant="small">To keep one, open it and switch off “This is a sample” first.</AppText>
          <View style={styles.button}>
            <Button label="Delete all samples" variant="secondary" compact onPress={() => setOpen(true)} />
          </View>
        </>
      )}
      <Dialog
        open={open}
        title="Delete all samples for good?"
        message={`${plural(count, 'item')} marked Sample will be removed: the articles with their comments and likes, the writers, the words, and the market figures with all their values. This is permanent: nobody can bring them back.`}
        confirmLabel="Delete all samples"
        danger
        busy={busy}
        error={error}
        confirmDisabled={!sure}
        onConfirm={() => void confirm()}
        onClose={close}>
        <AppText>Your real videos stay and keep their topics. Only a video that you marked as a sample yourself is removed too.</AppText>
        <Toggle label="I understand that this cannot be undone" value={sure} disabled={busy} onChange={setSure} />
      </Dialog>
    </Panel>
  );
}

const styles = StyleSheet.create({ button: { alignSelf: 'flex-start' } });
