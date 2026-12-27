import type { Metadata } from 'expo-router/server';

import { SHARE_IMAGE, SITE_HIDDEN, siteUrl } from '@/constants/site';
import { APP_NAME } from '@/constants/theme';
import type { Article, Content } from '@/lib/types';

const DESCRIPTION = 170;

/** One line that ends on a whole word. */
export function clip(text: string, max = DESCRIPTION): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const end = cut.lastIndexOf(' ');
  return `${cut.slice(0, end > max / 2 ? end : max - 1).replace(/[\s,;:.–-]+$/, '')}…`;
}

export const pageTitle = (title: string) => `${title} | ${APP_NAME}`;

/** On every public page until launch. The title, description and picture stay, so a shared link still has its preview. */
const STAY_AWAY: Metadata['robots'] = { index: false, follow: false, noarchive: true, nosnippet: true };

/** What search engines and shared links show for a public page. Runs on the server. */
export function pageMeta({
  title,
  fullTitle = pageTitle(title),
  description,
  path,
  image,
  imageAlt,
  openGraph,
}: {
  title: string;
  /** The title of the browser tab, when it is not "title | site". */
  fullTitle?: string;
  description: string;
  /** The page's own address. Never taken from the request, which can carry anything. */
  path: string;
  image?: string | null;
  imageAlt?: string;
  openGraph?: Metadata['openGraph'];
}): Metadata {
  const url = siteUrl(path);
  const shared = siteUrl(SHARE_IMAGE.path);
  const picture = image
    ? { url: image, alt: imageAlt || title }
    : shared
      ? { url: shared, alt: 'SPX', width: SHARE_IMAGE.width, height: SHARE_IMAGE.height }
      : undefined;
  const text = clip(description);
  return {
    title: fullTitle,
    description: text,
    alternates: url ? { canonical: url } : undefined,
    robots: SITE_HIDDEN ? STAY_AWAY : { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: {
      title,
      description: text,
      siteName: APP_NAME,
      locale: 'en_GB',
      type: 'website',
      url,
      images: picture,
      ...openGraph,
    },
    twitter: {
      card: picture ? 'summary_large_image' : 'summary',
      title,
      description: text,
      images: picture && { url: picture.url, alt: picture.alt },
    },
  };
}

/** For a public page whose content did not arrive in time. */
export const lateMeta = (): Metadata => ({ title: APP_NAME, robots: SITE_HIDDEN ? STAY_AWAY : undefined });

/** For pages that do not belong in search engines. */
export const hiddenMeta = (title: string): Metadata => ({ title: pageTitle(title), robots: { index: false } });

export const youtubeImage = (id: string | null) => (id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null);

/** The title in the browser tab. It must be the same on the server and in the browser. Older servers send no seoTitle. */
export const articleTitle = (article: Article) => article.seoTitle || article.title;
export const articleDescription = (article: Article) => clip(article.seoDescription || article.summary);
export const articleImage = (article: Article) => article.imageUrl ?? youtubeImage(article.youtubeId);
export const videoDescription = (video: Content) => clip(video.caption || video.synopsis || video.title);
