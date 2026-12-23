import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TopicArt } from '@/components/topic-art';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import type { TopicSlug } from '@/lib/types';

import { isWebAddress } from './format-text';

interface Picture {
  imageUrl: string;
  imageAlt: string;
  imageCredit: string;
}

/** The picture's address, description and credit, with the picture itself so that mistakes are seen at once. */
export function PictureFields({
  value,
  topic,
  error,
  disabled,
  onChange,
}: {
  value: Picture;
  topic: TopicSlug | null;
  error?: string | null;
  disabled?: boolean;
  onChange: (change: Partial<Picture>) => void;
}) {
  const url = value.imageUrl.trim();
  const usable = isWebAddress(url);
  const [failed, setFailed] = useState<string | null>(null);
  const broken = usable && failed === url;
  return (
    <View style={styles.columns}>
      <View style={styles.fields}>
        <Field
          label="Picture address"
          hint="Optional. Starts with https://. Use only pictures you have the right to show."
          value={value.imageUrl}
          onChangeText={(imageUrl) => onChange({ imageUrl })}
          error={error ?? (broken ? 'No picture was found at this address.' : null)}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
        />
        {url !== '' && (
          <>
            <Field
              label="Picture description"
              hint="Says what the picture shows, for people who cannot see it."
              value={value.imageAlt}
              onChangeText={(imageAlt) => onChange({ imageAlt })}
              maxLength={300}
              editable={!disabled}
            />
            <Field
              label="Picture credit"
              hint="The photographer or agency."
              value={value.imageCredit}
              onChangeText={(imageCredit) => onChange({ imageCredit })}
              maxLength={200}
              editable={!disabled}
            />
          </>
        )}
      </View>
      <View style={styles.preview}>
        {usable && !broken ? (
          <Image key={url} source={{ uri: url }} style={styles.image} contentFit="cover" alt={value.imageAlt} onError={() => setFailed(url)} />
        ) : (
          <TopicArt topic={topic} />
        )}
        <AppText variant="meta">
          {usable && !broken ? 'Preview' : 'Without a picture, the linked video’s picture or this drawing is shown.'}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.lg },
  fields: { flexGrow: 3, flexShrink: 1, flexBasis: 320, minWidth: 0, gap: Spacing.md },
  preview: { flexGrow: 1, flexShrink: 1, flexBasis: 240, maxWidth: 360, gap: 6 },
  image: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.surface },
});
