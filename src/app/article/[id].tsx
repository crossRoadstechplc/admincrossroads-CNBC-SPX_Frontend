import { useIsFocused, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { ArticleBody } from '@/components/article-body';
import { Comments } from '@/components/comments';
import { EngagementBar } from '@/components/engagement-bar';
import { FigureRow } from '@/components/figures';
import { Screen } from '@/components/screen';
import { articleStory, StoryList, StoryRow, videoStory, type Story } from '@/components/stories';
import { Picture } from '@/components/thumbnail';
import { TopicLink } from '@/components/topic-link';
import { LinkButton } from '@/components/ui/button';
import { Notice, StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { VideoPlayer } from '@/components/video-player';
import { Portrait } from '@/components/voice-card';
import { TermItem } from '@/components/word-list';
import { APP_NAME, Colors, Layout, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { LEVELS } from '@/hooks/learn-levels';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { Article } from '@/lib/types';

const UNAVAILABLE = 'Article not available';

/** Link previews. Runs on the server without a login, and private and missing articles look the same. */
export const generateMetadata: GenerateMetadataFunction = async (request, params) => {
  let article: Article | null = null;
  try {
    article = await api.getArticle(String(params.id));
  } catch (error) {
    // The page itself still loads and shows the problem.
    console.error('Link preview failed:', error instanceof Error ? error.message : error);
  }
  if (!article || article.visibility !== 'public') {
    return { title: `${UNAVAILABLE} | ${APP_NAME}`, robots: { index: false } };
  }
  const title = article.isSample ? `Sample: ${article.title}` : article.title;
  const description = article.summary.replace(/\s+/g, ' ').slice(0, 200);
  const image =
    article.imageUrl ?? (article.youtubeId ? `https://i.ytimg.com/vi/${article.youtubeId}/hqdefault.jpg` : undefined);
  return {
    title: `${article.title} | ${APP_NAME}`,
    description,
    // Temporary content does not belong in search engines.
    robots: article.isSample ? { index: false } : undefined,
    openGraph: {
      title,
      description,
      siteName: APP_NAME,
      type: 'article',
      url: request ? request.url.split(/[?#]/)[0] : undefined,
      images: image,
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image },
  };
};

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, data, error, retry } = useLoad(useCallback(() => api.getArticle(id), [id]));
  if (status === 'ready' && data) return <Page key={id} article={data} />;
  return (
    <Screen title={status === 'ready' ? UNAVAILABLE : status === 'error' ? 'Article' : undefined} width="reading">
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock title="This article could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && (
        <StateBlock title={UNAVAILABLE} message="It may have been removed, or the link may be wrong.">
          <LinkButton href="/" label="Go to the homepage" variant="secondary" />
        </StateBlock>
      )}
    </Screen>
  );
}

function Page({ article }: { article: Article }) {
  const breakpoint = useBreakpoint();
  const phone = breakpoint === 'phone';
  const desktop = breakpoint === 'desktop';
  const focused = useIsFocused();
  const { video, writer, terms, figures } = article;
  const path = `/article/${article.id}`;
  const hasRail = terms.length > 0 || figures.length > 0;

  return (
    <Screen title={article.title} band={video ? <VideoPlayer video={video} active={focused} /> : undefined}>
      <View style={[styles.page, desktop && styles.pageDesktop]}>
        <View style={[styles.main, desktop && styles.mainDesktop]}>
          <View style={styles.intro}>
            {article.kind === 'opinion' ? (
              <TopicLink href="/opinion" label="Opinion" />
            ) : article.kind === 'explainer' ? (
              <TopicLink href="/learn" label={article.level ? `Learn: ${LEVELS[article.level].name}` : 'Learn'} />
            ) : null}
            {article.kind === 'news' && <TopicLink topic={article.topic} />}
            <AppText variant={phone ? 'titleSmall' : 'title'} level={1}>
              {article.title}
            </AppText>
            <AppText variant="lead">{article.summary}</AppText>
            <View style={styles.byline}>
              {writer && <Portrait writer={writer} size={40} />}
              <View style={styles.shrink}>
                {writer && (
                  <AppText variant="label">
                    {writer.name}
                    {writer.role ? <AppText variant="small">{`, ${writer.role}`}</AppText> : null}
                  </AppText>
                )}
                <AppText variant="small">
                  {formatDate(article.publishedAt ?? article.createdAt)} · {article.readingMinutes} min read
                </AppText>
              </View>
            </View>
            {article.isSample && <Notice announce={false}>Sample content. Not real news.</Notice>}
          </View>
          {!video && (
            <View style={styles.figure}>
              <Picture
                imageUrl={article.imageUrl}
                alt={article.imageAlt}
                youtubeId={article.youtubeId}
                topic={article.topic}
                seed={article.id}
                large
              />
              {article.imageUrl && article.imageCredit ? (
                <AppText variant="meta">Picture: {article.imageCredit}</AppText>
              ) : null}
            </View>
          )}
          {article.keyPoints.length > 0 && (
            <View style={styles.short}>
              <AppText variant="headline" level={2} color={Colors.primary}>
                The short version
              </AppText>
              <View role="list" style={styles.points}>
                {article.keyPoints.map((point, index) => (
                  <View key={index} role="listitem" style={styles.point}>
                    <View style={styles.marker} />
                    <AppText style={styles.pointText}>{point}</AppText>
                  </View>
                ))}
              </View>
            </View>
          )}
          <ArticleBody body={article.body} />
          {!desktop && hasRail && <Extras article={article} />}
          <WhereNext article={article} />
          <EngagementBar content={{ ...article, youtubeId: null }} path={path} />
          <Comments contentId={article.id} path={path} initialCount={article.commentCount} />
        </View>
        {desktop && hasRail && (
          <View role="complementary" aria-label="Words and numbers" style={styles.rail}>
            <Extras article={article} />
          </View>
        )}
      </View>
    </Screen>
  );
}

function Extras({ article: { terms, figures } }: { article: Article }) {
  return (
    <View style={styles.extras}>
      {terms.length > 0 && (
        <View style={styles.block}>
          <SectionTitle>Words to know</SectionTitle>
          {terms.map((term) => (
            <TermItem key={term.id} term={term} />
          ))}
          <LinkButton href="/learn" label="All words" variant="secondary" compact />
        </View>
      )}
      {figures.length > 0 && (
        <View>
          <SectionTitle>The numbers</SectionTitle>
          {figures.some((figure) => figure.isSample) && (
            <AppText variant="small" style={styles.sampleLine}>
              {figures.every((figure) => figure.isSample)
                ? 'Sample data. Not real prices.'
                : 'Figures marked Sample are not real prices.'}
            </AppText>
          )}
          <StoryList>
            {figures.map((figure) => (
              <FigureRow key={figure.id} figure={figure} />
            ))}
          </StoryList>
        </View>
      )}
    </View>
  );
}

/** Up to four things to go on with. An extra: when it cannot be loaded it is simply not there. */
async function findNext(article: Article): Promise<Story[]> {
  const { id, kind, topic, level, video } = article;
  const [page, path, opinions] = await Promise.all([
    topic ? api.getTopicPage(topic) : null,
    kind === 'explainer' ? api.getLearnPath() : null,
    kind === 'opinion' ? api.listArticles({ kind: 'opinion' }) : null,
  ]);
  const lessons = path?.flatMap((step) => step.articles) ?? [];
  const here = lessons.findIndex((lesson) => lesson.id === id);
  const found = [
    // Only onwards from a lesson that is itself on the path.
    ...(level && here >= 0 ? lessons.slice(here + 1, here + 3) : []).map(articleStory),
    ...(opinions?.items ?? []).filter((item) => item.id !== id).slice(0, 2).map(articleStory),
    ...(page?.articles.items ?? []).filter((item) => item.id !== id).slice(0, 2).map(articleStory),
    ...(page?.explainers ?? []).filter((item) => item.id !== id).slice(0, 1).map(articleStory),
    ...(page?.videos ?? []).filter((item) => item.id !== video?.id).slice(0, 1).map(videoStory),
  ];
  return found.filter((story, index) => found.findIndex((other) => other.id === story.id) === index).slice(0, 4);
}

function WhereNext({ article }: { article: Article }) {
  const { data } = useLoad(useCallback(() => findNext(article), [article]));
  const phone = useBreakpoint() === 'phone';
  if (!data?.length) return null;
  return (
    <View>
      <SectionTitle>Where next</SectionTitle>
      <StoryList>
        {data.map((story) => (
          <StoryRow key={story.id} story={story} large={!phone} />
        ))}
      </StoryList>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: Spacing.xl },
  pageDesktop: { flexDirection: 'row', justifyContent: 'center', gap: 56 },
  main: { gap: Spacing.xl },
  mainDesktop: { flex: 1, maxWidth: Layout.form + 40 },
  rail: { width: Layout.rail },
  intro: { gap: 14 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shrink: { flexShrink: 1 },
  figure: { gap: 6 },
  short: { backgroundColor: Colors.surface, borderTopWidth: 4, borderTopColor: Colors.accent, padding: Spacing.lg, gap: 12 },
  points: { gap: 12 },
  point: { flexDirection: 'row', gap: 12 },
  marker: { width: 8, height: 8, marginTop: 9, backgroundColor: Colors.primary },
  pointText: { flex: 1 },
  extras: { gap: Spacing.xl },
  block: { gap: Spacing.md, alignItems: 'stretch' },
  sampleLine: { paddingTop: Spacing.xs },
});
