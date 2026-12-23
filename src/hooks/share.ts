import { Platform, Share } from 'react-native';

export type ShareResult = 'shared' | 'copied' | 'cancelled';

/** The public website, once it has an address. Until then there is no page of ours that other people can open. */
const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/+$/, '');

function linkFor(path: string, youtubeId: string | null): string | null {
  if (SITE_URL) return `${SITE_URL}${path}`;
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
