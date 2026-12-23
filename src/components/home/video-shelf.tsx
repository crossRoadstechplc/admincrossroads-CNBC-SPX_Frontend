import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Content } from '@/lib/types';

import { Band } from '../screen';
import { Grid, StoryCard, StoryList, StoryRow, videoStory } from '../stories';
import { LinkButton } from '../ui/button';
import { SectionTitle } from '../ui/section-title';

export function VideoShelf({ videos }: { videos: Content[] }) {
  const breakpoint = useBreakpoint();
  return (
    <Band tone="surface" label="Videos">
      <SectionTitle action={<LinkButton href="/videos" label="All videos" variant="secondary" compact />}>
        More videos
      </SectionTitle>
      {breakpoint === 'phone' ? (
        <StoryList>
          {videos.slice(0, 6).map((video) => (
            <StoryRow key={video.id} story={videoStory(video)} />
          ))}
        </StoryList>
      ) : (
        <Grid columns={breakpoint === 'tablet' ? 2 : 4}>
          {videos.slice(0, 8).map((video) => (
            <StoryCard key={video.id} story={videoStory(video)} text={false} />
          ))}
        </Grid>
      )}
    </Band>
  );
}
