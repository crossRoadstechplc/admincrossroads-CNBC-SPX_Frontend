import { SHARE_IMAGE, SITE_URL, siteUrl } from '@/constants/site';
import { APP_NAME } from '@/constants/theme';
import { articlePath, watchPath } from '@/hooks/paths';
import type { Article, Content } from '@/lib/types';

import { articleDescription, articleImage, videoDescription, youtubeImage } from './meta';

// Descriptions of our pages in the words of schema.org, for search engines. Null while the site has no address, and for
// samples, which are not real.

type Thing = Record<string, unknown>;
const context = { '@context': 'https://schema.org' };

const organization = (): Thing => ({
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: APP_NAME,
  url: `${SITE_URL}/`,
  logo: { '@type': 'ImageObject', url: siteUrl(SHARE_IMAGE.path), width: SHARE_IMAGE.width, height: SHARE_IMAGE.height },
});

export function siteData(): Thing | null {
  if (!SITE_URL) return null;
  return {
    ...context,
    '@graph': [
      organization(),
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: APP_NAME,
        url: `${SITE_URL}/`,
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

/** The way from the homepage to a page. The last one is the page itself. */
export function breadcrumbs(steps: { name: string; path: string }[]): Thing | null {
  if (!SITE_URL) return null;
  return {
    ...context,
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...steps].map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: siteUrl(path),
    })),
  };
}

/** Changes from before it was published do not count. */
export function modifiedAt({ createdAt, publishedAt, updatedAt }: Article): string {
  const published = publishedAt ?? createdAt;
  return updatedAt && updatedAt > published ? updatedAt : published;
}

export function articleData(article: Article, section: string | undefined): Thing | null {
  if (!SITE_URL || article.isSample || article.visibility !== 'public') return null;
  const url = siteUrl(articlePath(article));
  const sources = article.sources ?? [];
  return {
    ...context,
    '@type': article.kind === 'news' ? 'NewsArticle' : 'Article',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    headline: article.title,
    description: articleDescription(article),
    image: [articleImage(article) ?? siteUrl(SHARE_IMAGE.path)],
    datePublished: article.publishedAt ?? article.createdAt,
    dateModified: modifiedAt(article),
    articleSection: section,
    inLanguage: 'en',
    isAccessibleForFree: true,
    author: article.writer ? { '@type': 'Person', name: article.writer.name, jobTitle: article.writer.role || undefined } : organization(),
    publisher: organization(),
    isBasedOn: sources.some((source) => source.url) ? sources.flatMap(({ url: link }) => (link ? [link] : [])) : undefined,
    citation: sources.length
      ? sources.map(({ name, url: link }) => ({
          '@type': 'CreativeWork',
          url: link ?? undefined,
          publisher: { '@type': 'Organization', name },
        }))
      : undefined,
  };
}

export function videoData(video: Content): Thing | null {
  const thumbnail = youtubeImage(video.source === 'youtube' ? video.youtubeId : null) ?? siteUrl(SHARE_IMAGE.path);
  if (!SITE_URL || video.isSample || video.visibility !== 'public') return null;
  const url = siteUrl(watchPath(video));
  return {
    ...context,
    '@type': 'VideoObject',
    '@id': url,
    url,
    mainEntityOfPage: url,
    name: video.title,
    description: videoDescription(video),
    thumbnailUrl: [thumbnail],
    uploadDate: video.publishedAt ?? video.createdAt,
    inLanguage: 'en',
    isFamilyFriendly: true,
    embedUrl: video.source === 'youtube' && video.youtubeId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}` : undefined,
    interactionStatistic: video.viewCount
      ? { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: video.viewCount }
      : undefined,
    publisher: organization(),
  };
}
