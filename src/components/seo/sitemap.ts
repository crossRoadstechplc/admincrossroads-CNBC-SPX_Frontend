import { SITE_HIDDEN, SITE_URL } from '@/constants/site';
import { APP_NAME } from '@/constants/theme';
import { articlePath, watchPath } from '@/hooks/paths';
import { api } from '@/lib/api';
import type { SitemapItem } from '@/lib/types';

const FIXED = ['/', '/videos', '/opinion', '/learn', '/market-data', '/privacy', '/terms'];
/** Search engines wait longer than people do, and the API may have to wake up. */
const LIMIT = 8000;
const TWO_DAYS = 2 * 86_400_000;

/** An empty list when the API fails or is late: the fixed pages are still worth sending. */
async function orNothing<T>(load: () => Promise<T[]>): Promise<T[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer from the API in ${LIMIT} ms`)), LIMIT);
  });
  try {
    return await Promise.race([Promise.resolve().then(load), late]);
  } catch (error) {
    console.error('Sitemap without everything:', error instanceof Error ? error.message : error);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
/** XML does not allow control characters at all. */
const xml = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, (sign) => ENTITIES[sign]);

const pathOf = (item: SitemapItem) => (item.type === 'video' ? watchPath(item) : articlePath(item));
const address = (path: string) => `<loc>${xml(SITE_URL + path)}</loc>`;

function answer(entries: string[], names = ''): Response {
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${names}>`,
    ...entries.map((entry) => `<url>${entry}</url>`),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}

/** A hidden site gives away no addresses. */
const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

/** Every public page. */
export async function sitemap(): Promise<Response> {
  if (SITE_HIDDEN) return notFound();
  const [items, topics] = await Promise.all([orNothing(() => api.listSitemap()), orNothing(() => api.listTopics())]);
  return answer([
    ...FIXED.map(address),
    ...topics.filter((topic) => topic.visible).map((topic) => address(`/topic/${topic.slug}`)),
    ...items.map((item) => `${address(pathOf(item))}<lastmod>${xml(item.updatedAt)}</lastmod>`),
  ]);
}

/** News and opinion of the last two days, in the form that Google News asks for. */
export async function newsSitemap(): Promise<Response> {
  if (SITE_HIDDEN) return notFound();
  const since = Date.now() - TWO_DAYS;
  const items = await orNothing(() => api.listSitemap());
  return answer(
    items
      .filter((item) => (item.kind === 'news' || item.kind === 'opinion') && Date.parse(item.publishedAt) >= since)
      .slice(0, 1000)
      .map(
        (item) =>
          `${address(pathOf(item))}<news:news><news:publication><news:name>${xml(APP_NAME)}</news:name>` +
          `<news:language>en</news:language></news:publication>` +
          `<news:publication_date>${xml(item.publishedAt)}</news:publication_date><news:title>${xml(item.title)}</news:title></news:news>`,
      ),
    ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"',
  );
}
