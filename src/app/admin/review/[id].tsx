import { useLocalSearchParams } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { useCallback } from 'react';

import { CmsPage } from '@/components/cms/page';
import { Handled, ReviewEditor } from '@/components/cms/review-editor';
import { useAdminData } from '@/components/cms/use-admin-data';
import { hiddenMeta } from '@/components/seo/meta';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return hiddenMeta('Review a draft');
}

export default function ReviewItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Review key={id} id={id} />;
}

function Review({ id }: { id: string }) {
  const load = useCallback(async () => ({ item: await api.adminGetReviewItem(id) }), [id]);
  const { data, error, retry } = useAdminData(load);
  if (data?.item?.type === 'article') return <ReviewEditor item={data.item} />;
  if (data && !data.item) return <Handled />;
  return (
    <CmsPage title="Review a draft">
      {data?.item ? (
        <StateBlock title="This is a video" message="Videos are checked in the video editor.">
          <LinkButton href={{ pathname: '/admin/videos/[id]', params: { id } }} replace label="Open the video" variant="secondary" />
        </StateBlock>
      ) : error ? (
        <StateBlock title="This draft could not be loaded" message={error} onRetry={retry} />
      ) : (
        <StateBlock loading />
      )}
    </CmsPage>
  );
}
