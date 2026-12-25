import { useLocalSearchParams, useRouter } from 'expo-router';
import type { LoaderFunction, Metadata } from 'expo-router/server';
import { useCallback, useState } from 'react';

import { FirstData } from '@/components/first-data';
import { LoadMore } from '@/components/load-more';
import { Screen } from '@/components/screen';
import { pageMeta } from '@/components/seo/meta';
import { Grid, LeadStory, StoryCard, StoryList, StoryRow, videoStory } from '@/components/stories';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import type { Answer, First } from '@/hooks/first-types';
import { firstData } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { usePaged } from '@/hooks/use-paged';
import { useTopics } from '@/hooks/use-topics';
import { api } from '@/lib/api';
import type { Content, Page, TopicSlug } from '@/lib/types';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Video',
    description: 'Interviews, market updates and explainers on video: business and money in Ethiopia and Africa, newest first.',
    path: '/videos',
  });
}

type FirstPage = Page<Content>;

export const loader: LoaderFunction<First<FirstPage>> = (request) =>
  firstData(request, null, async () => {
    const wanted = request && new URL(request.url).searchParams.get('topic');
    const topic = wanted && (await api.listTopics()).find(({ slug, visible }) => visible && slug === wanted);
    return topic ? api.listTopicVideos(topic.slug) : api.listPublicContent();
  });

const ALL = 'all';

export default function VideosScreen() {
  return <FirstData<FirstPage>>{(first) => <VideoPage first={first} />}</FirstData>;
}

function VideoPage({ first }: { first: Answer<FirstPage> | null }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ topic?: string }>();
  const { topics } = useTopics();
  // An unknown topic in the address shows everything.
  const topic = topics?.find(({ slug }) => slug === params.topic);
  const waiting = Boolean(params.topic) && !topics;
  const shown = topic?.slug ?? (waiting ? params.topic! : ALL);
  const [firstShown] = useState(shown);
  const choose = (value: TopicSlug | typeof ALL) => router.setParams({ topic: value === ALL ? undefined : value });
  return (
    <Screen title={topic ? `${topic.name} videos` : 'Video'} top={<PageIntro title="Video" text="All videos, newest first." />}>
      {topics && topics.length > 0 && (
        <Choice
          label="Show videos about"
          options={[{ value: ALL, label: 'All' }, ...topics.map(({ slug, name }) => ({ value: slug, label: name }))]}
          value={topic?.slug ?? ALL}
          onChange={choose}
        />
      )}
      {/* While the topics are not known, the videos are shown without the choice. */}
      <Videos
        key={shown}
        topic={topic?.slug}
        first={shown === firstShown ? (first?.data ?? null) : null}
        onAll={() => choose(ALL)}
      />
    </Screen>
  );
}

function Videos({ topic, first, onAll }: { topic: TopicSlug | undefined; first: FirstPage | null; onAll: () => void }) {
  const list = usePaged(
    useCallback((cursor?: string) => (topic ? api.listTopicVideos(topic, cursor) : api.listPublicContent(cursor)), [topic]),
    first,
  );
  const breakpoint = useBreakpoint();
  const { items, status, error, reload } = list;
  if (status === 'loading') return <StateBlock loading />;
  if (status === 'error') {
    return <StateBlock title="Videos could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />;
  }
  const [lead, ...others] = items;
  if (!lead) {
    return (
      <StateBlock title="No videos yet" message="Published videos will appear here.">
        {topic && <Button label="Show all videos" variant="secondary" onPress={onAll} />}
      </StateBlock>
    );
  }
  return (
    <>
      <LeadStory story={videoStory(lead)} wide={breakpoint !== 'phone'} large={breakpoint === 'desktop'} />
      {breakpoint === 'phone' ? (
        <StoryList>
          {others.map((video) => (
            <StoryRow key={video.id} story={videoStory(video)} />
          ))}
        </StoryList>
      ) : (
        <Grid columns={breakpoint === 'tablet' ? 2 : 4}>
          {others.map((video) => (
            <StoryCard key={video.id} story={videoStory(video)} text={false} />
          ))}
        </Grid>
      )}
      <LoadMore list={list} />
    </>
  );
}
