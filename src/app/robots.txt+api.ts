import { siteUrl } from '@/constants/site';

/** Hiding the whole site until launch is done with X-Robots-Tag in vercel.json, not here. */
export function GET(): Response {
  const maps = [siteUrl('/sitemap.xml'), siteUrl('/news-sitemap.xml')].filter(Boolean).map((url) => `Sitemap: ${url}`);
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /login', 'Disallow: /search', '', ...maps, ''];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
