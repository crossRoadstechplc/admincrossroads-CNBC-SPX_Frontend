import { useIsFocused, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Comments } from '@/components/comments';
import { EngagementBar } from '@/components/engagement-bar';
import { Screen } from '@/components/screen';
import { StoryList, StoryRow, summary, videoStory } from '@/components/stories';
import { TopicLink } from '@/components/topic-link';
import { Transcript } from '@/components/transcript';
import { LinkButton } from '@/components/ui/button';
import { Notice, StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { VideoPlayer } from '@/components/video-player';
import { APP_NAME, Colors, Layout, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';

const UNAVAILABLE = 'Video not available';
const RAIL_SIZE = 8;

/** Link previews. Runs on the server without a login, and private and missing videos look the same. */
export const generateMetadata: GenerateMetadataFunction = async (request, params) => {
  let content: Content | null = null;
  try {
    content = await api.getPublicContent(String(params.id));
  } catch (error) {
    // The page itself still loads and shows the problem. In production the server needs EXPO_PUBLIC_API_URL
    // at run time too, because it is not built into server code.
    console.error('Link preview failed:', error instanceof Error ? error.message : error);
  }
  if (!content || content.visibility !== 'public') {
    return { title: `${UNAVAILABLE} | ${APP_NAME}`, robots: { index: false } };
  }
  const description = (content.caption || content.synopsis).replace(/\s+/g, ' ').slice(0, 200);
  const image = content.youtubeId ? `https://i.ytimg.com/vi/${content.youtubeId}/hqdefault.jpg` : undefined;
  return {
    title: `${content.title} | ${APP_NAME}`,
    description,
    openGraph: {
      title: content.title,
      description,
      siteName: APP_NAME,
      type: 'video.other',
      url: request ? request.url.split(/[?#]/)[0] : undefined,
      images: image,
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title: content.title, description, images: image },
  };
};

export default function WatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // A new id starts from scratch rather than showing the previous video's state.
  return <Watch key={id} id={id} />;
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; content: Content | null };

function Watch({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const focused = useIsFocused();
  const breakpoint = useBreakpoint();
  const more = useMoreVideos(id);

  const load = useCallback(() => api.getPublicContent(id), [id]);
  useEffect(() => {
    let active = true;
    load().then(
      (content) => active && setState({ status: 'ready', content }),
      (error) => active && setState({ status: 'error', message: errorMessage(error) }),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  if (state.status === 'loading') {
    return (
      <Screen width="reading">
        <StateBlock loading />
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen title="Video" width="reading">
        <StateBlock
          title="This video could not be loaded"
          message={state.message}
          onRetry={() => {
            setState({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
        />
      </Screen>
    );
  }
  const { content } = state;
  if (!content) {
    return (
      <Screen title={UNAVAILABLE} width="reading">
        <StateBlock title={UNAVAILABLE} message="It may have been removed, or the link may be wrong.">
          <LinkButton href="/videos" label="See all videos" variant="secondary" />
        </StateBlock>
      </Screen>
    );
  }

  const desktop = breakpoint === 'desktop';
  const path = `/watch/${content.id}`;
  const caption = summary(content, [content.caption]);
  return (
    <Screen title={content.title} band={<VideoPlayer video={content} active={focused} />}>
      <View style={[styles.page, desktop && styles.pageDesktop]}>
        <View style={[styles.article, desktop && styles.articleDesktop, more?.length === 0 && styles.articleAlone]}>
          <View style={styles.intro}>
            <TopicLink topic={content.topic} />
            <AppText variant={breakpoint === 'phone' ? 'titleSmall' : 'title'} level={1}>
              {content.title}
            </AppText>
            {caption ? <AppText variant="lead">{caption}</AppText> : null}
            <AppText variant="small">{formatDate(content.publishedAt ?? content.createdAt)}</AppText>
            {content.isSample && <Notice announce={false}>Sample content. Not real news.</Notice>}
          </View>
          <EngagementBar content={content} path={path} />
          {content.synopsis ? (
            <View style={styles.intro}>
              <SectionTitle>Synopsis</SectionTitle>
              <AppText>{content.synopsis}</AppText>
            </View>
          ) : null}
          {content.transcript ? <Transcript text={content.transcript} /> : null}
          <Comments contentId={content.id} path={path} initialCount={content.commentCount} />
        </View>
        {/* Holds the space on desktop while loading, so the article does not move when the rail arrives. */}
        {!more && desktop && <View style={styles.railSpace} />}
        {more && more.length > 0 && (
          <View role="complementary" aria-label="More videos" style={desktop && [styles.railSpace, styles.rail]}>
            <SectionTitle>More videos</SectionTitle>
            <StoryList>
              {more.map((item) => (
                <StoryRow key={item.id} story={videoStory(item)} large={breakpoint === 'tablet'} />
              ))}
            </StoryList>
          </View>
        )}
      </View>
    </Screen>
  );
}

/** Other public videos for the rail, null while loading. It is an extra, so if it fails there is simply no rail. */
function useMoreVideos(id: string): Content[] | null {
  const [items, setItems] = useState<Content[] | null>(null);
  useEffect(() => {
    let active = true;
    api.listPublicContent().then(
      (page) => active && setItems(page.items.filter((item) => item.id !== id).slice(0, RAIL_SIZE)),
      () => active && setItems([]),
    );
    return () => {
      active = false;
    };
  }, [id]);
  return items;
}

const styles = StyleSheet.create({
  page: { gap: Spacing.xl },
  pageDesktop: { flexDirection: 'row', justifyContent: 'center' },
  article: { gap: Spacing.lg },
  articleDesktop: { flex: 1 },
  articleAlone: { maxWidth: Layout.reading },
  railSpace: { width: Layout.rail + Spacing.lg },
  rail: {
    borderLeftWidth: 1,
    borderLeftColor: Colors.border,
    paddingLeft: Spacing.lg,
  },
  intro: { gap: 12 },
});
