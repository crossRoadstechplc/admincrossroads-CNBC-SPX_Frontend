import type { Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { formatDate, formatNumber } from '@/hooks/format';
import { articlePath, watchPath } from '@/hooks/paths';
import { useTopics } from '@/hooks/use-topics';
import type { SearchHit, TopicSlug } from '@/lib/types';

import { chartUnit, itemNote } from '../price-parts';
import { articleStory, videoStory, type Story } from '../stories';
import { Picture } from '../thumbnail';
import { FollowLink } from '../ui/follow-link';
import { AppText, type AppTextProps } from '../ui/text';

/** How a result is opened from where the search is. */
export interface Go {
  /** Runs before a link is followed. See FollowLink. */
  follow: (href: Href) => (event: { preventDefault(): void }) => void;
  replace?: boolean;
}

export interface FoundPage {
  type: 'page';
  href: Href;
  name: string;
}

export const wordsOf = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Text with the words that were searched for marked. It only ever makes text, never markup. */
function Marked({ text, query, ...rest }: AppTextProps & { text: string; query: string }) {
  const words = wordsOf(query)
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Every second part is one of the words.
  const parts = words.length ? text.split(new RegExp(`(${words.join('|')})`, 'giu')) : [text];
  return (
    <AppText {...rest}>
      {parts.map((part, index) =>
        index % 2 ? (
          <AppText key={index} {...rest} numberOfLines={undefined} style={[rest.style, styles.mark]}>
            {part}
          </AppText>
        ) : (
          part
        ),
      )}
    </AppText>
  );
}

interface Row {
  href: Href;
  title: string;
  /** Under the title. */
  text?: string;
  facts?: string;
  story?: Story;
  /** At the right: a number and its unit. */
  price?: [string, string];
}

function rowOf(hit: SearchHit | FoundPage, topicName: (slug: TopicSlug | null) => string | undefined): Row {
  const facts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');
  switch (hit.type) {
    case 'article': {
      const { article, excerpt } = hit;
      const lesson = article.kind === 'explainer';
      return {
        href: articlePath(article),
        title: article.title,
        text: excerpt,
        facts: facts(
          article.kind === 'opinion' ? 'Opinion' : lesson ? '' : 'News',
          article.writer?.name,
          topicName(article.topic),
          lesson ? `${article.readingMinutes} min read` : formatDate(article.publishedAt ?? article.createdAt),
        ),
        story: article.imageUrl || article.youtubeId ? articleStory(article) : undefined,
      };
    }
    case 'video':
      return {
        href: watchPath(hit.video),
        title: hit.video.title,
        text: hit.excerpt,
        facts: facts(topicName(hit.video.topic), formatDate(hit.video.publishedAt ?? hit.video.createdAt)),
        story: videoStory(hit.video),
      };
    case 'term':
      return { href: { pathname: '/learn', params: { word: hit.term.term } }, title: hit.term.term, text: hit.term.meaning };
    case 'price': {
      const { item } = hit;
      const { id, kind, name, decimals, price } = item;
      return {
        href: { pathname: '/market-data', params: { prices: kind, price: id } },
        title: name,
        facts: facts(kind === 'commodity' ? '' : itemNote(item), formatDate(price.asOf), price.sourceName),
        price: [formatNumber(price.value, decimals), chartUnit(item)],
      };
    }
    case 'topic':
      return { href: { pathname: '/topic/[slug]', params: { slug: hit.topic.slug } }, title: hit.topic.name };
    case 'page':
      return { href: hit.href, title: hit.name };
  }
}

/** One result, which is one link. */
export function Hit({ hit, query, go }: { hit: SearchHit | FoundPage; query: string; go: Go }) {
  const { nameOf } = useTopics();
  const { href, title, text, facts, story, price } = rowOf(hit, nameOf);
  return (
    <FollowLink href={href} replace={go.replace} onFollow={go.follow(href)}>
      <Pressable style={(state) => [styles.row, isOver(state) && styles.over]}>
        {(state) => (
          <>
            {story && (
              <View style={styles.picture}>
                <Picture {...story.picture} topic={story.topic} seed={story.id} />
              </View>
            )}
            <View style={styles.text}>
              <Marked variant="headlineSmall" text={title} query={query} color={isOver(state) ? Colors.link : undefined} />
              {text ? <Marked variant="small" text={text} query={query} numberOfLines={3} /> : null}
              {facts ? <AppText variant="meta">{facts}</AppText> : null}
            </View>
            {price && (
              <View style={styles.price}>
                <AppText variant="headlineSmall" style={styles.number}>
                  {price[0]}
                </AppText>
                <AppText variant="meta" style={styles.number}>
                  {price[1]}
                </AppText>
              </View>
            )}
          </>
        )}
      </Pressable>
    </FollowLink>
  );
}

const isOver = (state: { pressed: boolean }) => {
  const { hovered, focused } = state as { hovered?: boolean; focused?: boolean };
  return state.pressed || Boolean(hovered || focused);
};

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  over: { backgroundColor: Colors.surface },
  picture: { width: 92, flexShrink: 0 },
  text: { flex: 1, minWidth: 0, gap: 3 },
  price: { maxWidth: '40%', alignItems: 'flex-end' },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  mark: { backgroundColor: Colors.mark },
});
