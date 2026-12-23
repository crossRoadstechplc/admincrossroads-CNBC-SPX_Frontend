import type { Metadata } from 'expo-router/server';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { CmsPage } from '@/components/cms/page';
import { ContentEditor } from '@/components/content-editor';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { APP_NAME } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Edit video | ${APP_NAME}`, robots: { index: false } };
}

export default function EditContentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Edit key={id} id={id} />;
}

function Edit({ id }: { id: string }) {
  const [content, setContent] = useState<Content | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.adminGetContent(id).then(
      (result) => active && setContent(result),
      (e) => active && setError(errorMessage(e)),
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  return (
    <CmsPage title="Edit video" narrow>
      {error ? (
        <StateBlock
          title="This video could not be loaded"
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : content === undefined ? (
        <StateBlock loading />
      ) : content === null ? (
        <StateBlock title="This video no longer exists">
          <LinkButton href="/admin/videos" label="All videos" variant="secondary" />
        </StateBlock>
      ) : (
        <ContentEditor content={content} />
      )}
    </CmsPage>
  );
}
