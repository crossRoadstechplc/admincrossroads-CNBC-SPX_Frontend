import type { Metadata } from 'expo-router/server';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { HomeBlocks } from '@/components/home/home-blocks';
import { Screen } from '@/components/screen';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { Homepage } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: APP_NAME, openGraph: { title: APP_NAME, siteName: APP_NAME, type: 'website' } };
}

/** Nothing published yet, whatever parts are switched on. */
const isEmpty = (home: Homepage) =>
  !home.stage &&
  !home.board.length &&
  !home.topStory &&
  !home.five.length &&
  !home.start.length &&
  !home.voices.length &&
  !home.videos.length &&
  home.topics.every(({ video, article, explainer }) => !video && !article && !explainer);

export default function HomeScreen() {
  const { status, data, error, retry } = useLoad(useCallback(() => api.getHomepage(), []));
  return (
    <Screen width="full">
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
