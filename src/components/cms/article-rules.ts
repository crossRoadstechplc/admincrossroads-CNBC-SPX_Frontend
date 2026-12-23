import type { Article, ArticleInput, ArticleKind, Visibility } from '@/lib/types';

import { isWebAddress } from './format-text';

/** What the form holds. Text as typed; the linked items themselves are kept beside it for showing. */
export type ArticleForm = Omit<ArticleInput, 'visibility' | 'imageUrl'> & { imageUrl: string };

export type ArticleField = 'title' | 'topic' | 'level' | 'summary' | 'body' | 'imageUrl';

/** Which optional parts suit each kind. The rest stays out of the way. */
export const USES: Record<ArticleKind, { level: boolean; extras: boolean; about: string }> = {
  news: { level: false, extras: true, about: 'What happened, and why it matters.' },
  opinion: { level: false, extras: false, about: 'One person’s view. Shown under Opinion and in Voices.' },
  explainer: { level: true, extras: true, about: 'Explains one idea from the start. Shown under Learn.' },
};

export function toForm(article: Article | null, kind: ArticleKind = 'news'): ArticleForm {
  return {
    kind: article?.kind ?? kind,
    topic: article?.topic ?? null,
    title: article?.title ?? '',
    summary: article?.summary ?? '',
    keyPoints: [0, 1, 2].map((i) => article?.keyPoints[i] ?? ''),
    body: article?.body ?? '',
    imageUrl: article?.imageUrl ?? '',
    imageAlt: article?.imageAlt ?? '',
    imageCredit: article?.imageCredit ?? '',
    level: article?.level ?? null,
    writerId: article?.writer?.id ?? null,
    videoId: article?.video?.id ?? null,
    termIds: article?.terms.map((t) => t.id) ?? [],
    figureIds: article?.figures.map((f) => f.id) ?? [],
    isSample: article?.isSample ?? false,
  };
}

export function toInput(form: ArticleForm, visibility: Visibility): ArticleInput {
  const imageUrl = form.imageUrl.trim();
  return {
    ...form,
    title: form.title.trim(),
    summary: form.summary.trim(),
    keyPoints: form.keyPoints.map((point) => point.trim()).filter(Boolean),
    body: form.body.trim(),
    imageUrl: imageUrl || null,
    imageAlt: imageUrl ? form.imageAlt.trim() : '',
    imageCredit: imageUrl ? form.imageCredit.trim() : '',
    level: USES[form.kind].level ? form.level : null,
    visibility,
  };
}

/** What has to be corrected before the server accepts this, by field. Mirrors the rules in docs/CONTRACT.md. */
export function problems(form: ArticleForm, visibility: Visibility): Partial<Record<ArticleField, string>> {
  const found: Partial<Record<ArticleField, string>> = {};
  if (!form.title.trim()) found.title = 'Enter a title.';
  if (form.imageUrl.trim() && !isWebAddress(form.imageUrl)) found.imageUrl = 'Enter a full address that starts with https://';
  // The server refuses these two also in private articles.
  if (/<\/?[a-z][^<>]*>|<!--/i.test(form.body)) found.body = 'The text contains HTML code. Paste it as plain text.';
  else if (/\]\(\s*(?!https:\/\/)/i.test(form.body)) found.body = 'A link in the text does not start with https://';
  if (visibility === 'private') return found;
  if (!form.summary.trim()) found.summary = 'Enter a summary.';
  if (!form.body.trim()) found.body = 'Write the text.';
  if (form.kind !== 'opinion' && !form.topic) found.topic = 'Choose a topic.';
  if (form.kind === 'explainer' && !form.level) found.level = 'Choose a level.';
  return found;
}

const MISSING: Record<ArticleField, string> = {
  title: 'a title',
  topic: 'a topic',
  level: 'a level',
  summary: 'a summary',
  body: 'the text',
  imageUrl: 'a correct picture address',
};

export const missingNames = (found: Partial<Record<ArticleField, string>>): string[] =>
  (Object.keys(MISSING) as ArticleField[]).filter((field) => found[field]).map((field) => MISSING[field]);
