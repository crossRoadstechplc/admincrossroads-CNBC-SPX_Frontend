import { useIsFocused, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction, LoaderFunction } from 'expo-router/server';
import { useCallback } from 'react';
import { View } from 'react-native';

import { ArticleView } from '@/components/article-view';
import { Comments } from '@/components/comments';
import { EngagementBar } from '@/components/engagement-bar';
import { FirstData } from '@/components/first-data';
import { Screen } from '@/components/screen';
import { JsonLd } from '@/components/seo/json-ld';
import { articleDescription, articleImage, articleTitle, hiddenMeta, pageMeta } from '@/components/seo/meta';
import { articleData, breadcrumbs, modifiedAt } from '@/components/seo/structured-data';
import { articleStory, StoryList, StoryRow, videoStory, type Story } from '@/components/stories';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { VideoPlayer } from '@/components/video-player';
import { APP_NAME } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { articlePath, idFrom } from '@/hooks/paths';
import { firstData, forHead } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { useTopics } from '@/hooks/use-topics';
import { api } from '@/lib/api';
import type { Article } from '@/lib/types';

const UNAVAILABLE = 'Article not available';

/** Without a login, so private and missing articles look the same. */
const getPublic = async (id: string) => {
  const article = await api.getArticle(id);
  return article?.visibility === 'public' ? article : null;
};

export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const id = idFrom(params.id);
  const found = await forHead(`article ${id}`, () => getPublic(id));
  // The page itself still loads.
  if (!found) return { title: APP_NAME };
  const article = found.data;
  if (!article) return hiddenMeta(UNAVAILABLE);
  return pageMeta({
    title: articleTitle(article),
    shareTitle: article.isSample ? `Sample: ${article.title}` : article.title,
    description: articleDescription(article),
    path: articlePath(article),
    image: articleImage(article),
    imageAlt: article.imageAlt,
    // Temporary content does not belong in search engines.
    index: !article.isSample,
    openGraph: {
      type: 'article',
      publishedTime: article.publishedAt ?? article.createdAt,
      modifiedTime: modifiedAt(article),
    },
  });
};

export const loader: LoaderFunction<First<Article | null>> = (request, params) => {
  const id = idFrom(params.id);
  return firstData(request, `article ${id}`, () => getPublic(id), true);
};

export default function ArticleScreen() {
  return <FirstData<Article | null>>{(first) => <Loaded first={first} />}</FirstData>;
}

function Loaded({ first }: { first: Answer<Article | null> | null }) {
  const id = idFrom(useLocalSearchParams<{ id: string }>().id);
  const { status, data, error, retry } = useLoad(useCallback(() => api.getArticle(id), [id]), first);
  if (status === 'ready' && data) return <Page key={id} article={data} />;
  return (
    <Screen title={status === 'ready' ? UNAVAILABLE : status === 'error' ? 'Article' : undefined} width="reading">
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock level={1} title="This article could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && (
        <StateBlock level={1} title={UNAVAILABLE} message="It may have been removed, or the link may be wrong.">
          <LinkButton href="/" label="Go to the homepage" variant="secondary" />
        </StateBlock>
      )}
    </Screen>
  );
}

function Page({ article }: { article: Article }) {
  const focused = useIsFocused();
  const topic = useTopics().nameOf(article.topic);
  const { video } = article;
  const path = articlePath(article);
  const section =
    article.kind === 'opinion'
      ? { name: 'Opinion', path: '/opinion' }
      : article.kind === 'explainer'
        ? { name: 'Learn', path: '/learn' }
        : topic && { name: topic, path: `/topic/${article.topic}` };

  return (
    <Screen title={articleTitle(article)} band={video ? <VideoPlayer video={video} active={focused} /> : undefined}>
      <JsonLd
        data={[
          articleData(article, section ? section.name : undefined),
          article.isSample ? null : breadcrumbs([...(section ? [section] : []), { name: article.title, path }]),
        ]}
      />
      <ArticleView article={article}>
        <WhereNext article={article} />
        <EngagementBar content={{ ...article, youtubeId: null }} path={path} />
        <Comments contentId={article.id} path={path} initialCount={article.commentCount} />
      </ArticleView>
    </Screen>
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
