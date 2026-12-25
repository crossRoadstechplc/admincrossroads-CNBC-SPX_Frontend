import type { HomeBlock, Homepage } from '@/lib/types';

import { Board } from './board';
import { FollowTheMoney } from './follow-the-money';
import { hasMarkets } from './market-words';
import { MarketsToday } from './markets-today';
import { Stage } from './stage';
import { StartHere } from './start-here';
import { TopStories } from './top-stories';
import { VideoShelf } from './video-shelf';
import { Voices } from './voices';

/** The parts of the homepage in the order they were given. A part without content is left out. */
export function HomeBlocks({ home }: { home: Homepage }) {
  return home.blocks.map((block) => <Block key={block} block={block} home={home} />);
}

function Block({ block, home }: { block: HomeBlock; home: Homepage }) {
  switch (block) {
    case 'stage':
      return home.stage && <Stage stage={home.stage} next={home.nextVideos} />;
    case 'board':
      return hasMarkets(home) ? (
        <MarketsToday groups={home.markets!} />
      ) : (
        home.board.length > 0 && <Board figures={home.board} />
      );
    case 'top':
      return (home.topStory || home.five.length > 0) && <TopStories five={home.five} story={home.topStory} />;
    case 'topics':
      return <FollowTheMoney topics={home.topics} />;
    case 'start':
      return home.start.length > 0 && <StartHere levels={home.start} />;
    case 'voices':
      return home.voices.length > 0 && <Voices articles={home.voices} />;
    case 'videos':
      return home.videos.length > 0 && <VideoShelf videos={home.videos} />;
    default:
      return null; // A part this version of the app does not know yet.
  }
}
