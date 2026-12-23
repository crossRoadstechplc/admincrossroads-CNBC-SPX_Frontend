import type { Metadata } from 'expo-router/server';

import { HomepageEditor } from '@/components/cms/homepage-editor';
import { CmsPage } from '@/components/cms/page';
import { useAdminData } from '@/components/cms/use-admin-data';
import { StateBlock } from '@/components/ui/notice';
import { APP_NAME } from '@/constants/theme';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return { title: `Homepage settings | ${APP_NAME}`, robots: { index: false } };
}

const load = () => api.adminGetHomepage();

export default function HomepageScreen() {
  const { data, error, retry } = useAdminData(load);
  if (data) return <HomepageEditor initial={data} />;
  return (
    <CmsPage title="Homepage">
      {error ? <StateBlock title="The homepage could not be loaded" message={error} onRetry={retry} /> : <StateBlock loading />}
    </CmsPage>
  );
}
