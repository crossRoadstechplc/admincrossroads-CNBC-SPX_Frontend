import { SITE_HIDDEN, siteUrl } from '@/constants/site';

const text = (lines: string[]) => new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export function GET(): Response {
  // While hidden nothing is blocked, on purpose: a blocked crawler never sees the noindex and can still list the address, and link previews need access.
  if (SITE_HIDDEN) return text(['User-agent: *', 'Allow: /', '']);
  const maps = [siteUrl('/sitemap.xml'), siteUrl('/news-sitemap.xml')].filter(Boolean).map((url) => `Sitemap: ${url}`);
  return text(['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /login', 'Disallow: /search', '', ...maps, '']);
}
