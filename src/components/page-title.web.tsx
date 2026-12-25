import { useIsFocused, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect } from 'react';

import { siteUrl } from '@/constants/site';
import { APP_NAME } from '@/constants/theme';

import { pageTitle } from './seo/meta';

/** The page that the server described. Its canonical address is right already. */
let described = typeof window === 'undefined' ? null : window.location.pathname;

export function PageTitle({ children, full }: { children?: string; full?: string }) {
  const pathname = usePathname();
  const focused = useIsFocused();

  // Browsers share and save the canonical address, so it follows when another page is opened inside the site.
  useEffect(() => {
    if (!focused || pathname === described) return;
    described = null;
    const url = siteUrl(pathname);
    if (url) document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  }, [pathname, focused]);

  return (
    <Head>
      <title>{full ?? (children ? pageTitle(children) : APP_NAME)}</title>
    </Head>
  );
}
