import type { Href } from 'expo-router';

/** Accepts only a path inside this app, so a crafted login link cannot send people to another site. */
export function safeNext(value: string | string[] | undefined): Href {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !/^\/(?![/\\])[^\\\s\u0000-\u001f]*$/.test(next) || /^\/login(?:[/?#]|$)/.test(next)) return '/';
  return next as Href;
}

/** Why someone was sent to the login page. The address carries only this code; the page has the wording. */
export type LoginReason = 'engage' | 'moderate' | 'expired';

export function loginHref(from: string, options: { reason?: LoginReason; mode?: 'create' } = {}): Href {
  return { pathname: '/login', params: { next: from, ...options } };
}
