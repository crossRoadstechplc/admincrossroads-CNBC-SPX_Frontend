import { APP_NAME } from './theme';

/** The website's own address, from .env.production. Empty while developing without it. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');

/** Search engines are told to stay away unless EXPO_PUBLIC_SITE_HIDDEN is exactly "false". A missing value keeps the site hidden. */
export const SITE_HIDDEN = process.env.EXPO_PUBLIC_SITE_HIDDEN !== 'false';

/** The full address of one of our pages or files, or undefined while the site has no address. */
export const siteUrl = (path: string): string | undefined => (SITE_URL ? `${SITE_URL}${path}` : undefined);

export const HOME_TITLE = `${APP_NAME} | Business news and markets in Ethiopia`;
export const HOME_DESCRIPTION =
  'Business news, exchange rates, prices, video and plain-language lessons about money and markets in Ethiopia and Africa.';

/** Shown when a page without a picture of its own is shared. The SPX logo on white, unaltered. In public/. */
export const SHARE_IMAGE = { path: '/share.png', width: 1200, height: 630 } as const;
