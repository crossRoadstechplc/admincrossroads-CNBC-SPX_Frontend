import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { formatDate, plural } from '@/hooks/format';
import { useTopics } from '@/hooks/use-topics';
import type { ArticleSummary, Content, TopicSlug } from '@/lib/types';

import { Picture } from './thumbnail';
import { HoverLink } from './ui/hover-link';
import { SampleTag } from './ui/sample-tag';
import { AppText } from './ui/text';
import { Views } from './ui/views';

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The first of these texts that says more than the headline above it. */
export function summary(content: { title: string }, texts: string[]): string | undefined {
  const title = oneLine(content.title).toLowerCase();
  return texts.map(oneLine).find((text) => text && text.toLowerCase() !== title);
}

/** What a card needs to know about a video or an article. */
export interface Story {
  id: string;
  href: Href;
  title: string;
  text: string | undefined;
  topic: TopicSlug | null;
  picture: { imageUrl: string | null; alt: string; youtubeId: string | null; video: boolean };
  isSample: boolean;
  /** Such as the date and the reading time. */
  facts: string[];
  /** Not set when there are none, so that a new video does not look ignored. */
  views?: number;
}

function counts(item: { likeCount: number; commentCount: number }): string[] {
  return [
    item.likeCount > 0 ? plural(item.likeCount, 'like') : '',
    item.commentCount > 0 ? plural(item.commentCount, 'comment') : '',
  ];
}

export function videoStory(video: Content): Story {
  return {
    id: video.id,
    href: { pathname: '/watch/[id]', params: { id: video.id } },
    title: video.title,
    text: summary(video, [video.caption, video.synopsis]),
    topic: video.topic,
    picture: { imageUrl: null, alt: '', youtubeId: video.source === 'youtube' ? video.youtubeId : null, video: true },
    isSample: video.isSample,
    facts: [formatDate(video.publishedAt ?? video.createdAt), ...counts(video)],
    views: video.viewCount || undefined,
  };
}

export function articleStory(article: ArticleSummary): Story {
  return {
    id: article.id,
    href: { pathname: '/article/[id]', params: { id: article.id } },
    title: article.title,
    text: summary(article, [article.summary]),
    topic: article.topic,
    picture: { imageUrl: article.imageUrl, alt: article.imageAlt, youtubeId: article.youtubeId, video: false },
    isSample: article.isSample,
    facts: [
      article.writer?.name ?? '',
      // A lesson does not go out of date with its day.
      article.kind === 'explainer' ? '' : formatDate(article.publishedAt ?? article.createdAt),
      `${article.readingMinutes} min read`,
      ...counts(article),
    ],
  };
}

/** The main story. `wide` puts the picture beside the text. */
export function LeadStory({ story, wide, large }: { story: Story; wide: boolean; large: boolean }) {
  return (
    <HoverLink
      href={story.href}
      look={wide ? styles.leadWide : styles.lead}
      render={(color) => (
        <>
          <View style={wide && styles.leadPicture}>
            <Picture {...story.picture} topic={story.topic} seed={story.id} large />
          </View>
          <View style={[styles.leadText, wide && styles.fill]}>
            <Kicker story={story} />
            <AppText variant={large ? 'title' : 'titleSmall'} level={3} color={color}>
              {story.title}
            </AppText>
            {story.text && (
              <AppText variant={large ? 'lead' : 'body'} color={Colors.muted} numberOfLines={4}>
                {story.text}
              </AppText>
            )}
            <Facts story={story} />
          </View>
        </>
      )}
    />
  );
}

/** Picture above the headline. */
export function StoryCard({ story, text = true }: { story: Story; text?: boolean }) {
  return (
    <HoverLink
      href={story.href}
      look={styles.card}
      render={(color) => (
        <>
          <Picture {...story.picture} topic={story.topic} seed={story.id} />
          <View style={styles.cardText}>
            <Kicker story={story} />
            <AppText variant="headline" level={3} color={color}>
              {story.title}
            </AppText>
            {text && story.text && (
              <AppText variant="small" numberOfLines={3}>
                {story.text}
              </AppText>
            )}
            <Facts story={story} />
          </View>
        </>
      )}
    />
  );
}

/** Small picture beside the headline. */
export function StoryRow({ story, large, onNavy }: { story: Story; large?: boolean; onNavy?: boolean }) {
  return (
    <HoverLink
      href={story.href}
      onNavy={onNavy}
      look={styles.row}
      render={(color) => (
        <>
          <View style={large ? styles.rowPictureLarge : styles.rowPicture}>
            <Picture {...story.picture} topic={story.topic} seed={story.id} />
          </View>
          <View style={styles.rowText}>
            {!onNavy && <Kicker story={story} />}
            <AppText
              variant={large ? 'headline' : 'headlineSmall'}
              level={3}
              color={color}
              numberOfLines={onNavy ? 2 : undefined}>
              {story.title}
            </AppText>
            <Facts story={story} onNavy={onNavy} />
          </View>
        </>
      )}
    />
  );
}

/** Stories under each other with a hairline between them. */
export function StoryList({ children, onNavy }: { children: ReactNode[]; onNavy?: boolean }) {
  return (
    <View>
      {children.map((child, index) => (
        <View key={index} style={index > 0 && [styles.ruled, onNavy && styles.ruledOnNavy]}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Equal columns that wrap. */
export function Grid({ columns, children }: { columns: number; children: ReactNode[] }) {
  return (
    <View style={styles.grid}>
      {children.map((child, index) => (
        <View key={index} style={[styles.cell, { width: `${100 / columns}%` }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

function Kicker({ story }: { story: Story }) {
  const name = useTopics().nameOf(story.topic);
  return name ? <AppText variant="kicker">{name}</AppText> : null;
}

export function Facts({ story, onNavy }: { story: Story; onNavy?: boolean }) {
  // Each fact stays in one piece when the line wraps.
  const text = story.facts
    .filter(Boolean)
    .map((part) => part.replaceAll(' ', '\u00a0'))
    .join(' · ');
  return (
    <View style={styles.facts}>
      {story.isSample && <SampleTag onNavy={onNavy} />}
      <AppText variant="meta" color={onNavy ? Colors.mutedOnPrimary : undefined} style={styles.factsText}>
        {text}
      </AppText>
      <Views count={story.views} color={onNavy ? Colors.mutedOnPrimary : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lead: { gap: 14 },
  leadWide: { flexDirection: 'row', gap: Spacing.lg },
  leadPicture: { flex: 1.5 },
  leadText: { gap: 10 },
  card: { gap: 12 },
  cardText: { gap: 6 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 12 },
  // Smaller only on the narrowest phones, to leave room for the headline.
  rowPicture: { width: '34%', maxWidth: 112 },
  rowPictureLarge: { width: 176 },
  rowText: { flex: 1, gap: 5 },
  ruled: { borderTopWidth: 1, borderTopColor: Colors.border },
  ruledOnNavy: { borderTopColor: Colors.borderOnPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -12, rowGap: Spacing.xl },
  cell: { paddingHorizontal: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.sm, rowGap: Spacing.xs },
  factsText: { flexShrink: 1 },
});
