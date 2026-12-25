import { Platform, Share } from 'react-native';

import { siteUrl } from '@/constants/site';

export type ShareResult = 'shared' | 'copied' | 'cancelled';

/** Without an address for the website there is no page of ours that other people can open. */
function linkFor(path: string, youtubeId: string | null): string | null {
  const url = siteUrl(path);
  if (url) return url;
  return youtubeId ? `https://youtu.be/${youtubeId}` : null;
}

/** Android and iOS share sheet. Android reports every closed sheet as shared. */
export async function shareContent(path: string, title: string, youtubeId: string | null): Promise<ShareResult> {
  const url = linkFor(path, youtubeId);
  const result = await Share.share(
    // iOS shows a preview for a separate link. Android has only the text.
    url && Platform.OS === 'ios' ? { message: title, url } : { title, message: url ? `${title}\n${url}` : title },
    { dialogTitle: title, subject: title },
  );
  return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
}
