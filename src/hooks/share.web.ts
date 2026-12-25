import { siteUrl } from '@/constants/site';

export type ShareResult = 'shared' | 'copied' | 'cancelled';

/** Opens the browser's share sheet, or copies the link where there is none. Throws if neither works. */
export async function shareContent(path: string, title: string): Promise<ShareResult> {
  const url = siteUrl(path) ?? `${window.location.origin}${path}`;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, url });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
      // Sharing is blocked or failed here: copy the link instead.
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
