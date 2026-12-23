import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { UploadHandle } from '@/lib/types';

import { Button } from './ui/button';
import { Notice } from './ui/notice';
import { AppText } from './ui/text';

/** Picks and uploads a video straight away, so a long upload runs while the text is being written. */
export function VideoUpload({
  hasVideo,
  onBusyChange,
  onUploaded,
}: {
  hasVideo: boolean;
  onBusyChange: (busy: boolean) => void;
  onUploaded: (path: string) => void;
}) {
  const [file, setFile] = useState<{ name: string; done: boolean } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = useRef<UploadHandle | null>(null);
  const cancelled = useRef(false);

  useEffect(
    () => () => {
      cancelled.current = true;
      upload.current?.cancel();
    },
    [],
  );

  async function choose() {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'video/*', base64: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      cancelled.current = false;
      setFile({ name: asset.name, done: false });
      setProgress(0);
      onBusyChange(true);
      // Browsers hand over the file itself. TODO(mobile): on phones this reads the whole video into memory first.
      const blob: Blob = (asset.file as Blob | undefined) ?? (await (await fetch(asset.uri)).blob());
      if (cancelled.current) return;
      upload.current = api.adminUploadVideo(blob, asset.name, setProgress);
      const path = await upload.current.promise;
      setFile({ name: asset.name, done: true });
      onUploaded(path);
    } catch (e) {
      setFile(null);
      if (!cancelled.current) setError(errorMessage(e));
    } finally {
      upload.current = null;
      setProgress(null);
      onBusyChange(false);
    }
  }

  function cancel() {
    cancelled.current = true;
    setFile(null);
    upload.current?.cancel();
  }

  const percent = progress === null ? null : Math.round(progress * 100);
  return (
    <View style={styles.box}>
      {percent === null ? (
        <View style={styles.row}>
          <Button
            label={hasVideo ? 'Replace video' : 'Choose video file'}
            variant="secondary"
            onPress={() => void choose()}
          />
          <AppText variant="small" style={styles.text}>
            {file?.done ? `Uploaded: ${file.name}` : 'MP4 or WebM work in every browser. MOV may not.'}
          </AppText>
        </View>
      ) : (
        <>
          <View style={styles.row}>
            <AppText variant="label" numberOfLines={1} style={styles.text}>
              Uploading {file?.name} · {percent}%
            </AppText>
            <Button label="Cancel upload" variant="secondary" compact onPress={cancel} />
          </View>
          <View
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            style={styles.track}>
            <View style={[styles.bar, { width: `${percent}%` }]} />
          </View>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexShrink: 1 },
  track: { height: 8, backgroundColor: Colors.border, overflow: 'hidden' },
  bar: { height: Spacing.sm, backgroundColor: Colors.primary },
});
