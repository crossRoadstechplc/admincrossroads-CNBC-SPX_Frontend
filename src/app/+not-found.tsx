import type { Metadata } from 'expo-router/server';

import { Screen } from '@/components/screen';
import { hiddenMeta } from '@/components/seo/meta';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';

export function generateMetadata(): Metadata {
  return hiddenMeta('Page not found');
}

export default function NotFoundScreen() {
  return (
    <Screen title="Page not found" width="reading">
      <StateBlock level={1} title="Page not found" message="The link may be wrong, or the page may have moved.">
        <LinkButton href="/" label="Go to the homepage" variant="secondary" />
      </StateBlock>
    </Screen>
  );
}
