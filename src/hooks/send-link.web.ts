export const SEND_LINK_LABEL = 'Copy link';

/** Copies the link. Returns what to tell the person, or null when there is nothing to say. Throws if it fails. */
export async function sendLink(url: string): Promise<string | null> {
  await navigator.clipboard.writeText(url);
  return 'Link copied.';
}
