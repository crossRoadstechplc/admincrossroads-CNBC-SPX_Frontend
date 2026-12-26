import { useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction, LoaderFunction } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { FigureTile } from '@/components/figures';
import { FirstData } from '@/components/first-data';
import { LoadMore } from '@/components/load-more';
import { Band, Screen } from '@/components/screen';
import { JsonLd } from '@/components/seo/json-ld';
import { hiddenMeta, pageMeta } from '@/components/seo/meta';
import { breadcrumbs } from '@/components/seo/structured-data';
import { articleStory, Grid, LeadStory, StoryCard, StoryList, StoryRow, videoStory } from '@/components/stories';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import { SectionTitle } from '@/components/ui/section-title';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { firstData, forHead } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { TopicPage } from '@/lib/types';

const UNAVAILABLE = 'Topic not found';

export const generateMetadata: GenerateMetadataFunction = async (_request, params) => {
  const slug = String(params.slug);
  const found = await forHead(`topic ${slug}`, () => api.getTopicPage(slug));
  // The page itself still loads.
  if (!found) return { title: APP_NAME };
  if (!found.data) return hiddenMeta(UNAVAILABLE);
  const { name, intro } = found.data.topic;
  // An admin may have written no introduction.
  const description = intro.trim() || `${name}: news, videos and lessons about business and money in Ethiopia and Africa.`;
  return pageMeta({ title: name, description, path: `/topic/${found.data.topic.slug}` });
};

export const loader: LoaderFunction<First<TopicPage | null>> = (request, params) => {
  const slug = String(params.slug);
  return firstData(request, `topic ${slug}`, () => api.getTopicPage(slug), true);
};

export default function TopicScreen() {
  return <FirstData<TopicPage | null>>{(first) => <Loaded first={first} />}</FirstData>;
}

function Loaded({ first }: { first: Answer<TopicPage | null> | null }) {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { status, data, error, retry } = useLoad(useCallback(() => api.getTopicPage(slug), [slug]), first);
  if (status === 'ready' && data) return <Topic key={slug} page={data} />;
  return (
    <Screen title={status === 'ready' ? UNAVAILABLE : status === 'error' ? 'Topic' : undefined} width="reading">
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock level={1} title="This topic could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' && (
        <StateBlock level={1} title={UNAVAILABLE} message="The link may be wrong, or the topic may have been removed.">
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
  const fetchPage = useCallback(
    (cursor?: string) => api.listArticles({ kind: 'news', topic: topic.slug }, cursor),
    [topic.slug],
  );
  // The first part came with the page.
  const list = usePaged(fetchPage, articles);
  const [lead, ...others] = list.items;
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
      <JsonLd data={[breadcrumbs([{ name: topic.name, path: `/topic/${topic.slug}` }])]} />
      {empty && <StateBlock message="No stories yet." />}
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
