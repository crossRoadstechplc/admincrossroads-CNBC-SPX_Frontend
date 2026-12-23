import { isRunningInExpoGo } from 'expo';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { ApiError } from '../types';
import { requireInAppPath } from './in-app-path';

export { requireInAppPath };

const PENDING = 'cnbc-spx.google';
/** Fixed in the API too, which never accepts a return address from the app. */
const RETURN_URL = 'cnbcspx://login';

interface Pending {
  verifier: string;
  next: string;
}

const base64url = (base64: string) => base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** The one-time code or the error in a return from Google. Null for every other link. */
function parseReturn(url: string | null) {
  const query = url && /^cnbcspx:\/\/\/?login\/?\?([^#]*)/i.exec(url)?.[1];
  if (!query) return null;
  const values = new URLSearchParams(query);
  const code = values.get('code');
  const error = values.get('error');
  return code || error ? { code, error } : null;
}

// Read once at the start: only a sign-in begun before the app was closed can still be waiting there.
let before: Promise<Pending | null> | undefined;
const startedBefore = () =>
  (before ??= SecureStore.getItemAsync(PENDING).then(
    (text) => (text ? (JSON.parse(text) as Pending) : null),
  ).catch(() => null));

const forget = () => SecureStore.deleteItemAsync(PENDING).catch(() => {});

let open = false;

/**
 * Shows Google in the system's browser sheet. The secret stays in the app, so the code that comes back is useless
 * to any other app. Returns null when the person closed the sheet, or when it was already open.
 */
export async function goToGoogle(baseUrl: string, next: string): Promise<{ code: string; verifier: string } | null> {
  if (open) return null;
  if (Platform.OS === 'android' && isRunningInExpoGo()) {
    // Android can only return to an installed app that owns the cnbcspx:// links.
    throw new ApiError('invalid', 'Google sign-in does not work inside Expo Go on Android. Use your email address.');
  }
  open = true;
  try {
    // An answer for a sign-in from before this one no longer counts.
    await startedBefore();
    before = Promise.resolve(null);
    const verifier = base64url(btoa(String.fromCharCode(...Crypto.getRandomBytes(32))));
    const challenge = base64url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      }),
    );
    // Kept on the phone in case the system closes the app while the browser is in front.
    await SecureStore.setItemAsync(PENDING, JSON.stringify({ verifier, next } satisfies Pending));

    const query = new URLSearchParams({ next, challenge, app: '1' });
    const result = await WebBrowser.openAuthSessionAsync(`${baseUrl}/api/google/start?${query}`, RETURN_URL, {
      // Same task as the app, so looking up a code in another app and coming back does not lose the page.
      createTask: false,
    });
    if (result.type !== 'success') return null;
    const back = parseReturn(result.url);
    if (back?.code) return { code: back.code, verifier };
    throw new ApiError(
      'invalid',
      back?.error === 'google_unavailable'
        ? 'Google sign-in is not available right now.'
        : 'You were not logged in with Google. Try again, or use your email address.',
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('unknown', 'Google sign-in could not be opened. Try again, or use your email address.');
  } finally {
    open = false;
    await forget();
  }
}

/** When the system closed the app during a sign-in: the code that started it again, and the secret kept on the phone. */
export async function takeReturn(): Promise<{ code: string; verifier: string } | null> {
  const [pending, url] = await Promise.all([startedBefore(), Linking.getInitialURL().catch(() => null)]);
  if (!pending) return null;
  await forget();
  const code = parseReturn(url)?.code;
  return code ? { code, verifier: pending.verifier } : null;
}

/**
 * Where the router goes for a link from the system; null stays on the current page. Ordinary links pass unchanged.
 * With the app open, the sign-in that is waiting takes the answer itself. An answer nobody asked for is dropped.
 */
export async function routeForLink(path: string, initial: boolean): Promise<string | null> {
  const back = parseReturn(path);
  if (!back) return path;
  if (!initial) return null;
  const pending = await startedBefore();
  if (!pending) return '/login';
  const answer: Record<string, string> = back.code ? { code: back.code } : { error: 'google' };
  return `/login?${new URLSearchParams({ next: pending.next, ...answer })}`;
}
