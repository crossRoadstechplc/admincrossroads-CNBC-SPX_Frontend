import type { Metadata } from 'expo-router/server';
import { useLocalSearchParams } from 'expo-router';

import { ArticleEditor } from '@/components/cms/article-editor';
import { KIND_NAMES } from '@/components/cms/labels';
import { APP_NAME } from '@/constants/theme';
import type { ArticleKind } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Write an article | ${APP_NAME}`, robots: { index: false } };
}

export default function NewArticleScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <ArticleEditor kind={kind && Object.hasOwn(KIND_NAMES, kind) ? (kind as ArticleKind) : 'news'} />;
}
