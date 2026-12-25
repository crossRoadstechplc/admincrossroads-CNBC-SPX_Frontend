import type { LoaderFunction, Metadata } from 'expo-router/server';
import { StyleSheet, View } from 'react-native';

import { FirstData } from '@/components/first-data';
import { LoadMore } from '@/components/load-more';
import { Screen } from '@/components/screen';
import { pageMeta } from '@/components/seo/meta';
import { Grid } from '@/components/stories';
import { StateBlock } from '@/components/ui/notice';
import { PageIntro } from '@/components/ui/page-intro';
import { VoiceCard } from '@/components/voice-card';
import { Spacing } from '@/constants/theme';
import type { Answer, First } from '@/hooks/first-types';
import { firstData } from '@/hooks/server-data';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { ArticleSummary, Page } from '@/lib/types';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Opinion',
    description: 'Writers on money, markets and policy in Ethiopia and Africa. These are their own views.',
    path: '/opinion',
  });
}

const fetchPage = (cursor?: string) => api.listArticles({ kind: 'opinion' }, cursor);

export const loader: LoaderFunction<First<Page<ArticleSummary>>> = (request) => firstData(request, null, () => fetchPage());

export default function OpinionScreen() {
  return <FirstData<Page<ArticleSummary>>>{(first) => <Opinion first={first} />}</FirstData>;
}

function Opinion({ first }: { first: Answer<Page<ArticleSummary>> | null }) {
  const list = usePaged(fetchPage, first?.data);
  const breakpoint = useBreakpoint();
  const { items, status, error, reload } = list;
  // One piece opens the page where there is room for it.
  const [lead, ...others] = items;
  return (
    <Screen
      title="Opinion"
      top={<PageIntro title="Opinion" text="Writers on money, markets and policy. These are their own views." />}>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Opinion could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && !lead && (
        <StateBlock title="No opinion pieces yet" message="Published pieces will appear here." />
      )}
      {status === 'ready' && lead && (
        <View style={styles.page}>
          <View style={styles.lead}>
            <VoiceCard article={lead} large={breakpoint !== 'phone'} />
          </View>
          {others.length > 0 && (
            <Grid columns={breakpoint === 'phone' ? 1 : breakpoint === 'tablet' ? 2 : 3}>
              {others.map((article) => (
                <VoiceCard key={article.id} article={article} />
              ))}
            </Grid>
          )}
          <LoadMore list={list} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: Spacing.xl, paddingTop: Spacing.sm },
  lead: { maxWidth: 820 },
});
