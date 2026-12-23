export interface TokenStore {
  get(): Promise<string | null>;
  set(token: string | null): Promise<void>;
  /** Tells other tabs that someone signed in or out. */
  announce(): void;
  subscribe(cb: () => void): () => void;
}

const TOKEN = 'cnbc-spx.token';
const CHANGED = 'cnbc-spx.session-changed';

/** False while a page is rendered on the server, where there is no session and nothing to store. */
const isBrowser = () => typeof document !== 'undefined' && typeof localStorage !== 'undefined';

/**
 * Web. Only used when the API runs on another site than the web app (SESSION_TRANSPORT=bearer on the server).
 * On the same site the server sets a cookie that scripts cannot read, and no token ever arrives here.
 */
export const tokenStore: TokenStore = {
  get: async () => (isBrowser() ? localStorage.getItem(TOKEN) : null),
  async set(token) {
    if (!isBrowser()) return;
    if (token) localStorage.setItem(TOKEN, token);
    else localStorage.removeItem(TOKEN);
  },
  announce() {
    if (isBrowser()) localStorage.setItem(CHANGED, String(Date.now()));
  },
  subscribe(cb) {
    if (!isBrowser()) return () => {};
    const listener = (event: StorageEvent) => {
      if (event.key === CHANGED) cb();
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  },
};
