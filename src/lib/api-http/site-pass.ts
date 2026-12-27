// The password lock of the website until launch (api/_site-lock.js). Its page puts the pass into a cookie, and the API
// wants to see it with every call. The apps have no pass: they work with a server that is not locked.

const COOKIE = 'site_pass';
/** Set while the page has reloaded because of the lock and nothing has worked since. */
const RELOADED = 'site-pass.reloaded';

const isBrowser = () => typeof document !== 'undefined' && typeof sessionStorage !== 'undefined';

export function sitePass(): string | null {
  if (isBrowser()) return new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(document.cookie)?.[1] ?? null;
  // While a page is made on the server. Set by api/index.js.
  return (globalThis as { __sitePass?: () => string | null }).__sitePass?.() ?? null;
}

function isLocked(status: number, text: string) {
  try {
    return status === 401 && (JSON.parse(text) as { code?: string }).code === 'site_locked';
  } catch {
    return false;
  }
}

/** When the API refuses the pass that was sent, forgets it and reloads the page once, which then asks for the password. */
export function checkSiteLock(status: number, text: string, sent: string | null) {
  if (!isBrowser()) return;
  if (!isLocked(status, text)) {
    if (sent && status < 500) sessionStorage.removeItem(RELOADED);
    return;
  }
  // Another tab may have a new pass by now.
  if (sent && sent === sitePass()) document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  if (sessionStorage.getItem(RELOADED)) return;
  sessionStorage.setItem(RELOADED, '1');
  window.location.reload();
}
