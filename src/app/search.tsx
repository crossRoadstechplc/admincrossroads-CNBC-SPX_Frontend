import { useLocalSearchParams } from 'expo-router';
import type { Metadata } from 'expo-router/server';

import { Screen } from '@/components/screen';
import { SearchBox } from '@/components/search/search-box';
import type { Go } from '@/components/search/search-hit';
import { hiddenMeta } from '@/components/seo/meta';
import { SectionTitle } from '@/components/ui/section-title';

export function generateMetadata(): Metadata {
  return hiddenMeta('Search');
}

const go: Go = { follow: () => () => {} };

/** For links from outside, such as /search?q=coffee. On the site the search opens over the page. */
export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string | string[] }>();
  const words = (Array.isArray(q) ? q[0] : (q ?? '')).slice(0, 100);
  return (
    <Screen title="Search" width="reading">
      <SectionTitle level={1}>Search</SectionTitle>
      <SearchBox key={words} initial={words} inPage autoFocus={!words} go={go} />
    </Screen>
  );
}
