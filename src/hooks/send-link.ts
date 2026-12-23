import { Share } from 'react-native';

export const SEND_LINK_LABEL = 'Share link';

/** Android and iOS: opens the share sheet, which includes copying. Returns what to tell the person, if anything. */
export async function sendLink(url: string): Promise<string | null> {
  await Share.share({ message: url });
  return null;
}
