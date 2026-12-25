import { useIsFocused, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction, LoaderFunction } from 'expo-router/server';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Comments } from '@/components/comments';
import { EngagementBar } from '@/components/engagement-bar';
import { FirstData } from '@/components/first-data';
import { Screen } from '@/components/screen';
import { JsonLd } from '@/components/seo/json-ld';
import { hiddenMeta, pageMeta, videoDescription, youtubeImage } from '@/components/seo/meta';
import { breadcrumbs, videoData } from '@/components/seo/structured-data';
import { StoryList, StoryRow, summary, videoStory } from '@/components/stories';
import { TopicLink } from '@/components/topic-link';
import { Transcript } from '@/components/transcript';
import { LinkButton } from '@/components/ui/button';
import { Notice, StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { VideoPlayer } from '@/components/video-player';
import { APP_NAME, Colors, Layout, Spacing } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { formatDate } from '@/hooks/format';
import { idFrom, watchPath } from '@/hooks/paths';
import { firstData, forHead } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { useTopics } from '@/hooks/use-topics';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';

const UNAVAILABLE = 'Video not available';
const RAIL_SIZE = 8;

/** Without a login, so private and missing videos look the same. */
const getPublic = async (id: string) => {
  const content = await api.getPublicContent(id);
  return content?.visibility === 'public' ? content : null;
};

export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const id = idFrom(params.id);
  const found = await forHead(`video ${id}`, () => getPublic(id));
  // The page itself still loads.
  if (!found) return { title: APP_NAME };
  const content = found.data;
  if (!content) return hiddenMeta(UNAVAILABLE);
  return pageMeta({
    title: content.title,
    shareTitle: content.isSample ? `Sample: ${content.title}` : content.title,
    description: videoDescription(content),
    path: watchPath(content),
    image: youtubeImage(content.youtubeId),
    index: !content.isSample,
    openGraph: { type: 'video.other' },
  });
};

export const loader: LoaderFunction<First<Content | null>> = (request, params) => {
  const id = idFrom(params.id);
  return firstData(request, `video ${id}`, () => getPublic(id), true);
};

export default function WatchScreen() {
  return <FirstData<Content | null>>{(first) => <Loaded first={first} />}</FirstData>;
}

function Loaded({ first }: { first: Answer<Content | null> | null }) {
  const id = idFrom(useLocalSearchParams<{ id: string }>().id);
  const [firstId] = useState(id);
  // A new id starts from scratch rather than showing the previous video's state.
  return <Watch key={id} id={id} first={id === firstId ? first : null} />;
}

function Watch({ id, first }: { id: string; first: Answer<Content | null> | null }) {
  const { status, data: content, error, retry } = useLoad(useCallback(() => api.getPublicContent(id), [id]), first);
  const focused = useIsFocused();
  const breakpoint = useBreakpoint();
  const more = useMoreVideos(id);
  const topic = useTopics().nameOf(content?.topic ?? null);

  if (status === 'loading') {
    return (
      <Screen width="reading">
        <StateBlock loading />
      </Screen>
    );
  }
  if (status === 'error') {
    return (
      <Screen title="Video" width="reading">
        <StateBlock level={1} title="This video could not be loaded" message={error} onRetry={retry} />
      </Screen>
    );
  }
  if (!content) {
    return (
      <Screen title={UNAVAILABLE} width="reading">
        <StateBlock level={1} title={UNAVAILABLE} message="It may have been removed, or the link may be wrong.">
          <LinkButton href="/videos" label="See all videos" variant="secondary" />
        </StateBlock>
      </Screen>
    );
  }

  const desktop = breakpoint === 'desktop';
  const path = watchPath(content);
  const caption = summary(content, [content.caption]);
  return (
    <Screen title={content.title} band={<VideoPlayer video={content} active={focused} />}>
      <JsonLd
        data={[
          videoData(content),
          content.isSample
            ? null
            : breadcrumbs([
                { name: 'Video', path: '/videos' },
                ...(topic ? [{ name: topic, path: `/topic/${content.topic}` }] : []),
                { name: content.title, path },
              ]),
        ]}
      />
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
