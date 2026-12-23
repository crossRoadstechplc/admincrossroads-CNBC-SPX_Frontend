import { useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { FigureTile } from '@/components/figures';
import { LoadMore } from '@/components/load-more';
import { Band, Screen } from '@/components/screen';
import { articleStory, Grid, LeadStory, StoryCard, StoryList, StoryRow, videoStory } from '@/components/stories';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import { SectionTitle } from '@/components/ui/section-title';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { TopicPage } from '@/lib/types';

const UNAVAILABLE = 'Topic not found';

export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  try {
    const page = await api.getTopicPage(String(params.slug));
    if (!page) return { title: `${UNAVAILABLE} | ${APP_NAME}`, robots: { index: false } };
    const { name, intro } = page.topic;
    return {
      title: `${name} | ${APP_NAME}`,
      description: intro,
      openGraph: { title: name, description: intro, siteName: APP_NAME, type: 'website' },
    };
  } catch (error) {
    // The page itself still loads and shows the problem.
    console.error('Topic preview failed:', error instanceof Error ? error.message : error);
    return { title: APP_NAME };
  }
};

export default function TopicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { status, data, error, retry } = useLoad(useCallback(() => api.getTopicPage(slug), [slug]));
  if (status === 'ready' && data) return <Topic key={slug} page={data} />;
  return (
    <Screen title={status === 'ready' ? UNAVAILABLE : status === 'error' ? 'Topic' : undefined} width="reading">
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock title="This topic could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && (
        <StateBlock title={UNAVAILABLE} message="The link may be wrong, or the topic may have been removed.">
          <LinkButton href="/" label="Go to the homepage" variant="secondary" />
        </StateBlock>
      )}
    </Screen>
  );
}

function Topic({ page }: { page: TopicPage }) {
  const { topic, figures, articles, explainers, videos } = page;
  const breakpoint = useBreakpoint();
  const phone = breakpoint === 'phone';
  const desktop = breakpoint === 'desktop';
  const columns = desktop ? 3 : 2;
  // The first part came with the page.
  const fetchPage = useCallback(
    (cursor?: string) =>
      cursor ? api.listArticles({ kind: 'news', topic: topic.slug }, cursor) : Promise.resolve(articles),
    [articles, topic.slug],
  );
  const list = usePaged(fetchPage);
  const [lead, ...others] = list.items.length ? list.items : articles.items;
  const empty = !lead && !explainers.length && !videos.length;

  return (
    <Screen
      title={topic.name}
      width="full"
      top={
        <PageIntro title={topic.name} text={topic.intro}>
          {figures.length > 0 && (
            <View style={[styles.figures, !phone && styles.figuresWide]}>
              {figures.map((figure) => (
                <View key={figure.id} style={[styles.figure, !phone && styles.figureWide]}>
                  <FigureTile figure={figure} onNavy />
                </View>
              ))}
            </View>
          )}
        </PageIntro>
      }>
      {empty && <StateBlock title="Nothing here yet" message={`Stories about ${topic.name} will appear here.`} />}
      {lead && (
        <Band label="Stories">
          <SectionTitle>Latest</SectionTitle>
          <LeadStory story={articleStory(lead)} wide={!phone} large={desktop} />
          {others.length > 0 &&
            (phone ? (
              <StoryList>
                {others.map((article) => (
                  <StoryRow key={article.id} story={articleStory(article)} />
                ))}
              </StoryList>
            ) : (
              <View style={styles.others}>
                <Grid columns={columns}>
                  {others.map((article) => (
                    <StoryCard key={article.id} story={articleStory(article)} />
                  ))}
                </Grid>
              </View>
            ))}
          <LoadMore list={list} />
        </Band>
      )}
      {explainers.length > 0 && (
        <Band tone="surface" label="Lessons">
          <SectionTitle action={<LinkButton href="/learn" label="All lessons" variant="secondary" compact />}>
            {`New to ${topic.name}?`}
          </SectionTitle>
          <Grid columns={phone ? 1 : columns}>
            {explainers.map((article) =>
              phone ? (
                <StoryRow key={article.id} story={articleStory(article)} />
              ) : (
                <StoryCard key={article.id} story={articleStory(article)} />
              ),
            )}
          </Grid>
        </Band>
      )}
      {videos.length > 0 && (
        <Band label="Videos">
          <SectionTitle
            action={
              <LinkButton
                href={{ pathname: '/videos', params: { topic: topic.slug } }}
                label="All videos on this"
                variant="secondary"
                compact
              />
            }>
            Watch
          </SectionTitle>
          {phone ? (
            <StoryList>
              {videos.slice(0, 6).map((video) => (
                <StoryRow key={video.id} story={videoStory(video)} />
              ))}
            </StoryList>
          ) : (
            <Grid columns={columns}>
              {videos.slice(0, columns * 2).map((video) => (
                <StoryCard key={video.id} story={videoStory(video)} text={false} />
              ))}
            </Grid>
          )}
        </Band>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  figures: { gap: Spacing.md },
  figuresWide: { flexDirection: 'row', gap: Spacing.lg, paddingTop: Spacing.sm },
  figure: { borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary, paddingTop: 12 },
  figureWide: { flex: 1, maxWidth: 400 },
  others: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.lg },
});
