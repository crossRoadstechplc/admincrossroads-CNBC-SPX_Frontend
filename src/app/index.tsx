import type { LoaderFunction, Metadata } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { FirstData } from '@/components/first-data';
import { HomeBlocks } from '@/components/home/home-blocks';
import { hasMarkets } from '@/components/home/market-words';
import { Screen } from '@/components/screen';
import { JsonLd } from '@/components/seo/json-ld';
import { pageMeta } from '@/components/seo/meta';
import { siteData } from '@/components/seo/structured-data';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { HOME_DESCRIPTION, HOME_TITLE } from '@/constants/site';
import { APP_NAME } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { firstData } from '@/hooks/server-data';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { Homepage } from '@/lib/types';

export function generateMetadata(): Metadata {
  return pageMeta({ title: HOME_TITLE, fullTitle: HOME_TITLE, description: HOME_DESCRIPTION, path: '/' });
}

export const loader: LoaderFunction<First<Homepage>> = (request) => firstData(request, null, () => api.getHomepage());

/** Nothing published yet, whatever parts are switched on. */
const isEmpty = (home: Homepage) =>
  !home.stage &&
  !home.board.length &&
  !hasMarkets(home) &&
  !home.topStory &&
  !home.five.length &&
  !home.start.length &&
  !home.voices.length &&
  !home.videos.length &&
  home.topics.every(({ video, article, explainer }) => !video && !article && !explainer);

export default function HomeScreen() {
  return <FirstData<Homepage>>{(first) => <Home first={first} />}</FirstData>;
}

function Home({ first }: { first: Answer<Homepage> | null }) {
  const { status, data, error, retry } = useLoad(useCallback(() => api.getHomepage(), []), first);
  return (
    <Screen fullTitle={HOME_TITLE} width="full">
      <JsonLd data={[siteData()]} />
      {/* The page starts with a video, so its main heading is for screen readers only. */}
      <View style={styles.hidden}>
        <AppText level={1}>{APP_NAME}</AppText>
      </View>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && <StateBlock title="The homepage could not be loaded" message={error} onRetry={retry} />}
      {status === 'ready' &&
        (isEmpty(data) ? (
          <StateBlock title="Nothing here yet" message="Published videos and stories will appear here." />
        ) : (
          <HomeBlocks home={data} />
        ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
});
