import type { Metadata } from 'expo-router/server';

import { CmsPage } from '@/components/cms/page';
import { ContentEditor } from '@/components/content-editor';
import { APP_NAME } from '@/constants/theme';

export function generateMetadata(): Metadata {
  return { title: `Add video | ${APP_NAME}`, robots: { index: false } };
}

export default function NewVideoScreen() {
  return (
    <CmsPage title="Add video" narrow>
      <ContentEditor />
    </CmsPage>
  );
}
