const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtube-nocookie.com', 'www.youtube-nocookie.com',
]);

/** Returns the 11-character video ID from a YouTube URL or bare ID, or null. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;

  // Parsed by hand: React Native's built-in URL class is incomplete.
  const match = /^(?:https?:\/\/)?([^/?#]+)(\/[^?#]*)?(?:\?([^#]*))?(?:#.*)?$/i.exec(text);
  if (!match) return null;
  const host = match[1].toLowerCase().replace(/:(80|443)$/, '');
  const segments = (match[2] ?? '').split('/').filter(Boolean);

  let id: string | undefined;
  if (host === 'youtu.be') {
    id = segments[0];
  } else if (HOSTS.has(host)) {
    if (segments[0] === 'watch') {
      id = (match[3] ?? '').split('&').find((p) => p.startsWith('v='))?.slice(2);
    } else if (['shorts', 'embed', 'live'].includes(segments[0])) {
      id = segments[1];
    }
  }
  return id && ID.test(id) ? id : null;
}
