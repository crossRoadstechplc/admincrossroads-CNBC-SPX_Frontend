import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { articlePath } from '@/hooks/paths';
import type { ArticleSummary, Writer } from '@/lib/types';

import { HoverLink } from './ui/hover-link';
import { SampleTag } from './ui/sample-tag';
import { AppText } from './ui/text';

/** The writer's photo, or their initials. */
export function Portrait({ writer, size = 48 }: { writer: Writer | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const photo = writer?.photoUrl?.startsWith('https://') && !failed ? writer.photoUrl : null;
  const initials = (writer?.name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word][0])
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join('')
    .toUpperCase();
  return (
    <View aria-hidden style={[styles.portrait, { width: size, height: size, borderRadius: size / 2 }]}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" alt="" onError={() => setFailed(true)} />
      ) : (
        <AppText variant="label" color={Colors.onPrimary}>
          {initials}
        </AppText>
      )}
    </View>
  );
}

/** An opinion piece. The writer comes first, because it is their view. */
export function VoiceCard({ article, large }: { article: ArticleSummary; large?: boolean }) {
  const { writer } = article;
  return (
    <HoverLink
      href={articlePath(article)}
      look={styles.card}
      render={(color) => (
        <>
          <View style={styles.writer}>
            <Portrait writer={writer} size={large ? 64 : 48} />
            <View style={styles.fill}>
              <AppText variant="label">{writer?.name ?? 'Opinion'}</AppText>
              {writer?.role ? <AppText variant="meta">{writer.role}</AppText> : null}
            </View>
          </View>
          <AppText variant={large ? 'titleSmall' : 'headline'} level={3} color={color}>
            {article.title}
          </AppText>
          <AppText variant={large ? 'lead' : 'small'} numberOfLines={large ? 5 : 3}>
            {article.summary}
          </AppText>
          <View style={styles.facts}>
            {article.isSample && <SampleTag />}
            <AppText variant="meta">
              {formatDate(article.publishedAt ?? article.createdAt)} · {article.readingMinutes} min read
            </AppText>
          </View>
        </>
      )}
    />
  );
}

const styles = StyleSheet.create({
  portrait: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: Colors.artMid },
  photo: { width: '100%', height: '100%' },
  card: { gap: 10, borderTopWidth: 2, borderTopColor: Colors.primary, paddingTop: Spacing.md },
  writer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fill: { flex: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
