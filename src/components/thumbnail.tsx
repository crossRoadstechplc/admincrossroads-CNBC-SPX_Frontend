import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import type { Content, TopicSlug } from '@/lib/types';

import { TopicArt } from './topic-art';
import { Icon } from './ui/icon';

/** YouTube answers a missing picture with a grey one this wide instead of an error. */
const MISSING_WIDTH = 120;

/**
 * A story's picture, 16:9: its own, else the one YouTube has for its video, else our drawing for the topic.
 * `large` asks YouTube for the sharpest picture first, which not every video has.
 */
export function Picture({
  imageUrl,
  alt = '',
  youtubeId,
  topic,
  seed,
  video,
  large = false,
  now = false,
}: {
  imageUrl?: string | null;
  /** Leave empty beside a headline that says the same. */
  alt?: string;
  youtubeId: string | null;
  topic: TopicSlug | null;
  /** The story's id, which decides how our drawing is shown. */
  seed?: string;
  /** Shows the play mark. */
  video?: boolean;
  large?: boolean;
  /** The main picture of a page: loaded straight away instead of when it scrolls into view. */
  now?: boolean;
}) {
  const urls = [
    ...(imageUrl?.startsWith('https://') ? [imageUrl] : []),
    ...(youtubeId
      ? [...(large ? ['maxresdefault'] : []), 'hqdefault'].map(
          (name) => `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/${name}.jpg`,
        )
      : []),
  ];
  const [failed, setFailed] = useState<readonly string[]>([]);
  const url = urls.find((candidate) => !failed.includes(candidate));
  const fail = (bad: string) => setFailed((all) => [...all, bad]);
  const described = Boolean(url && url === imageUrl && alt);

  return (
    <View style={styles.frame} aria-hidden={!described || undefined}>
      {url ? (
        <Image
          key={url}
          source={{ uri: url }}
          style={styles.image}
          contentFit="cover"
          {...(now && { loading: 'eager', priority: 'high' })}
          alt={described ? alt : ''}
          onLoad={({ source }) => url !== imageUrl && source.width > 0 && source.width <= MISSING_WIDTH && fail(url)}
          onError={() => fail(url)}
        />
      ) : (
        <TopicArt topic={topic} seed={seed} />
      )}
      {video && (
        <View style={styles.badge}>
          <Icon name="play" size={16} color={url ? Colors.onPrimary : Colors.accent} />
        </View>
      )}
    </View>
  );
}

/** The picture of a video. */
export function Thumbnail({
  content,
  large = false,
}: {
  content: Pick<Content, 'source' | 'youtubeId'> & { id?: string; topic?: TopicSlug | null };
  large?: boolean;
}) {
  return (
    <Picture
      youtubeId={content.source === 'youtube' ? content.youtubeId : null}
      topic={content.topic ?? null}
      seed={content.id}
      video
      large={large}
    />
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.surface, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  badge: { position: 'absolute', right: 0, bottom: 0, padding: 4, backgroundColor: Colors.primary },
});
