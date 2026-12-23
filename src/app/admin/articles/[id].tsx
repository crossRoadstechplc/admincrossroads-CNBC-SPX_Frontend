import type { Metadata } from 'expo-router/server';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { ArticleEditor } from '@/components/cms/article-editor';
import { CmsPage } from '@/components/cms/page';
import { useAdminData } from '@/components/cms/use-admin-data';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { APP_NAME } from '@/constants/theme';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return { title: `Edit article | ${APP_NAME}`, robots: { index: false } };
}

export default function EditArticleScreen() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const router = useRouter();
  const [justSaved] = useState(saved === '1');

  // Said once. Without this, reloading the page would say it again.
  useEffect(() => {
    if (saved) router.setParams({ saved: undefined });
  }, [saved, router]);

  return <Edit key={id} id={id} justSaved={justSaved} />;
}

function Edit({ id, justSaved }: { id: string; justSaved: boolean }) {
  const load = useCallback(async () => ({ article: await api.adminGetArticle(id) }), [id]);
  const { data, error, retry } = useAdminData(load);
  if (data?.article) return <ArticleEditor article={data.article} justSaved={justSaved} />;
  return (
    <CmsPage title="Edit article">
      {error ? (
        <StateBlock title="This article could not be loaded" message={error} onRetry={retry} />
      ) : data ? (
        <StateBlock title="This article no longer exists">
          <LinkButton href="/admin/articles" label="All articles" variant="secondary" />
        </StateBlock>
      ) : (
        <StateBlock loading />
      )}
    </CmsPage>
  );
}
