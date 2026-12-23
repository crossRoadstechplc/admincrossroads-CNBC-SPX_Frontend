import { ApiError } from '../types';
import { requireInAppPath } from './in-app-path';

export { requireInAppPath };

const VERIFIER = 'cnbc-spx.google';

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Leaves the page. The secret stays in this tab, so the code that comes back is useless to anyone else. */
export async function goToGoogle(baseUrl: string, next: string): Promise<{ code: string; verifier: string } | null> {
  if (typeof document === 'undefined') throw new ApiError('invalid', 'Google sign-in needs a browser or the mobile app.');
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(VERIFIER, verifier);
  window.location.assign(`${baseUrl}/api/google/start?next=${encodeURIComponent(next)}&challenge=${challenge}`);
  return null;
}

/** After a return from Google: the one-time code in the address and the secret kept by this tab. */
export async function takeReturn(): Promise<{ code: string; verifier: string } | null> {
  if (typeof document === 'undefined' || typeof sessionStorage === 'undefined') return null;
  if (window.location.pathname !== '/login') return null;
  const verifier = sessionStorage.getItem(VERIFIER);
  const code = new URLSearchParams(window.location.search).get('code');
  if (verifier) sessionStorage.removeItem(VERIFIER);
  return code && verifier ? { code, verifier } : null;
}
