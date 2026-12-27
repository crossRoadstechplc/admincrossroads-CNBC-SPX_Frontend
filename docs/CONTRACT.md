# CNBC-SPX build contract

One Expo (SDK 58) codebase. Web first; Android and iOS follow from the same code.

## Ownership
- Backend: `server/**`, `supabase/**`, `src/lib/api/**`, `src/lib/youtube.ts`, `tests/**`, `.env.example`
- Frontend: `src/app/**`, `src/components/**`, `src/hooks/**`, `src/constants/**`, `src/global.css`, `app.json`
- Shared, changed only by the lead: `src/lib/types.ts`, `package.json`, this file
- Mobile: `app.json`, app icons and splash in `assets/`, `**/*.native.*`, `src/components/youtube-player.tsx`, `src/components/google-sign-in.tsx`, `src/hooks/share.ts`, `src/lib/api-http/*.native.ts`, installing native packages. Other shared screens only once the frontend agent is done with them

## Interface
- `import { api } from '@/lib/api'` gives the `Api` object typed in `src/lib/types.ts`.
- `src/lib/youtube.ts`: `parseYouTubeId(input: string): string | null` accepts watch, youtu.be, shorts, embed and live URLs, or a bare 11-character ID; rejects other hosts.
- Env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`. No service key ever reaches the app.

## Rules the database enforces (the UI only mirrors them)
- Private content, its video file, comments, likes and shares are unreachable for non-admins, including by direct ID.
- Only admins write content or upload. Nobody can make themselves admin.
- `source=youtube` needs a valid `youtubeId` and no `videoPath`; `source=upload` the reverse.
- Title 1-200 characters, comment 1-2000 after trimming. Public content needs a title, synopsis and transcript.
- There are no guest sessions. Liking, commenting, reporting and blocking need an account; comments show the display name. Watching, reading comments and sharing are open to everyone. The author's user ID is never exposed through public comments.
- One like per user per content. Share counts one per tap, rate limited by account or by IP address when logged out. Counters are kept by the database and cannot be written by clients.
- Comments are rate limited and filtered by a blocked-word list. Hidden comments and banned authors are enforced server-side.

## Routes
`/` feed, `/watch/[id]`, `/login`, `/admin` list, `/admin/new`, `/admin/[id]`, `/admin/moderation`

## Backend move: Express API on Neon (replaces Supabase)
Decided by the user on 2026-12-23. Until the switch, the app still runs on `supabase/`; keep that folder untouched.

- `server/` is its own Node project (own `package.json`, TypeScript, Express). It is the only code that connects to Neon or video storage.
- Web, Android and iOS call it over HTTP through the same `Api` interface in `src/lib/types.ts`. No database driver, connection string or storage key in the app. The app knows only `EXPO_PUBLIC_API_URL` (local: `http://localhost:4000`).
- Login: Better Auth running inside Express, tables in Neon: email and password, and Google. No guests: the user decided on 2026-12-23 that likes and comments must belong to an account.
- Every rule under "Rules the database enforces" still holds, enforced by the API, with database constraints kept as a second layer.
- Server secrets live in `server/.env` (ignored by git), with `server/.env.example` committed. Known test logins never go into Neon, which is reachable from the internet.
- Tests run on a throwaway local Postgres, never on Neon.

## Mobile app (Android and iOS)
Same Expo codebase and the same API as the web. Android is built and tested first, on this Windows computer; iOS needs Expo's cloud build and an Apple Developer account.

- YouTube plays inside the app (react-native-webview with YouTube's own embedded player), never by opening the YouTube app or a browser. Do not hide YouTube's controls, logo or ads.
- Session token in expo-secure-store.
- Google login: the system browser sheet (expo-web-browser) opens `<API>/api/google/start?next=<path>&challenge=<challenge>&app=1`. The API returns to the fixed address `cnbcspx://login?code=<one-time code>` or `?error=<code>`, and the app swaps the code, with its secret verifier, at `/api/session/exchange`. The API never takes a return address from the caller.
- Admin screens may stay web first; viewers come first on phones.
- Store rules already covered by the API: report, block and moderate comments. Still needed before release: deleting one's own account in the app, a privacy policy, and Sign in with Apple or an equivalent on iOS, since Google login is offered.

## Transcripts from YouTube captions
The channel (`UCU0w9kN8GhATQQnSrPC46SA`, CNBC Africa - SPX) is managed by somebody other than the user, who approves access once.

- An admin makes a one-time link (works once, 7 days) and sends it to the channel's owner. It opens a plain page on the API that says what is asked and why, then goes to Google. The owner needs no account here and never shares a password.
- Google scope: `https://www.googleapis.com/auth/youtube.force-ssl` only (captions.download accepts nothing narrower). The server only ever calls channels.list, captions.list, captions.download and token endpoints. It never writes to YouTube.
- Redirect URI: `<API_URL>/api/youtube/callback`. Same Google client as login, but separate from login: approving creates no user and no session.
- Only that channel is accepted. People invited to a channel cannot use the YouTube API, so the approval must come from the channel's own account; the wrong-channel message says so.
- The refresh token is encrypted at rest and never leaves the server, its logs or its error messages.
- A transcript is a draft put in the editor's field. It is never saved or published without an admin pressing Save.
- Uploaded files are not covered yet.

## Theme: SPX brand in a CNBC-style news layout
SPX supplies the brand (from spxafrica.com): logo `assets/images/spx-logo.png` on white, unaltered; navy `#112241`; amber `#FFB13D` as the single accent; Inter. CNBC supplies the editorial layout and density. cnbc.com blocks automated access, so its side is from general knowledge, not measured values.

- Header: white masthead with the SPX logo at the left, which leads home, and the CNBC Africa logo alone at the right (on phones between the SPX logo and the icons), then a full-width navy navigation bar with white bold links, an amber underline on the current one, and the account at its right end (on phones in the menu). Only links that go somewhere real.
- Front page: one large lead story, a "Latest" column of headlines split by hairlines, then a "More videos" grid.
- Section titles: bold navy with a thick navy rule above and a short amber segment at its left.
- Headlines: heavy, tight, near-black, turning link blue `#005594` on hover. Metadata small and grey.
- Watch page: player on a full-width navy band; article below with a "More videos" rail on desktop.
- Square corners (0-2px), hairline dividers in place of bordered cards, compact spacing, light theme only.
- No made-up market data, tickers, categories, bylines or "live" labels. 

### Logos (CNBC Africa Logo Usage Guide v01, August 2026)
- The brand mark is two separate, unaltered images in the header, one at each end: `assets/images/spx-logo.png`, then `assets/brand/cnbc-africa-1c.png` (529x288, the one-colour version meant for partner lock-ups). Never merge them into one graphic.
- CNBC Africa logo: at least 32px high; white background; no recolouring, effects, cropping, stretching or text beside it.
- Clear space on all four sides of it: at least 0.45 x its height (the width of its C), and preferably more. No line, text, button or edge inside that space.
- The PNG was taken from the guide. Replace it with the supplied `CNBC_AFRICA_LOGO_1C_RGB.svg` before launch.
- The guide says to confirm in writing with the licensor that the Africa logo is released before any external use.

## Content expansion: sections, homepage and CMS (approved by the user on 2026-12-23)
Mobile work is on hold. Section ideas came from Bloomberg's categories; the user asked that its layout is NOT copied. Keep the SPX and CNBC Africa brand rules above.

- Sections: Markets, Economics, Finance, Industries, Technology, Policy, Opinion, Explainers (public name "Learn"), Video, plus Market data. Later: calendar, newsletter, podcasts, events.
- Idea behind every page: watch, read, understand. A topic links its video, its article and its explainer.
- Navigation: News (the six news sections), Market data, Learn, Opinion, Video, search. Search opens a panel over the current page (below the header, on phones the whole screen under it), also with "/"; only a result leaves the page. The panel's code is loaded when it is first needed.
- Homepage, top to bottom: stage (featured video chosen in the CMS, muted, looping between a start and end time, with sound and pause; headline and button beside it, never over the YouTube player; three next videos); the board (market figures with time and source); "Today in five" beside the top story; "Follow the money" (six topics, each showing one video, one article, one explainer); "Start here" learning path; voices; video shelf.
- Stage fallback: newest public video. Reduced motion or data saving: still picture with a play button.
- Topic page: navy band with its key figures, lead, stories, "New to ...?" explainers, topic videos. Article page: short version, text, words to know, the numbers, where next, then like, share, comments. Market data: tabs, chart, table, source and time always shown. Learn: three levels in order and a word list.
- CMS: homepage manager (slots, order, show or hide, preview, publish), articles, videos, market data, learn, writers, comments.
- No sample content: migration 011 deletes what was marked as a sample, and nothing adds any. Topic introductions may be empty. The website shows and asks nothing about samples; its API layer still sends `isSample: false` for new articles, and for writers, words and figures, because the server requires it. `isSample` and `GET`/`DELETE /api/admin/samples` stay until no website in use calls them. Nothing is copied from Bloomberg or CNBC.
- No explainer texts (user's decision, 2026-12-26): no page or section, public or admin, has a sentence that only describes it. A topic's introduction shows only when an admin wrote one. What stays: errors, status, warnings about something permanent, public or costly, sources and dates, short format hints, plain empty lines, legal pages. Search engine descriptions stay too, also where the page has no such text; a topic without an introduction gets one made from its name.
- Parts without content are left out, with their headings. Learn, Opinion and a topic without content show one short line. Their menu links stay.
- Data: articles share likes, shares, comments and moderation with videos, so their ids work with the same calls. Video lists and `/watch` never return articles, and article calls never return videos. Private rules are the same for both. Public articles need a title, summary and body; news and explainers also need a topic; explainers need a level.
- Pictures are https addresses for now, because there is no file storage yet. Without one, the app draws its own topic picture.
- Only admins manage content. Separate writer and editor logins are undecided.

Routes, public: `/` homepage, `/topic/[slug]`, `/article/[id]`, `/learn`, `/opinion`, `/videos`, `/watch/[id]`, `/market-data`, `/search` (the same search in a page, only for links from outside), `/login`.
Routes, CMS: `/admin` overview, `/admin/homepage`, `/admin/articles` (news, opinion, explainers), `/admin/articles/new`, `/admin/articles/[id]`, `/admin/videos`, `/admin/videos/new`, `/admin/videos/[id]`, `/admin/market-data`, `/admin/learn` (order and word list), `/admin/topics`, `/admin/writers`, `/admin/moderation`. Old addresses `/admin/new` and `/admin/<video id>` redirect.

Ownership for this stage:
- Backend agent: `server/**`, `src/lib/api-http/**`, `src/lib/api/**`.
- Public pages agent: `src/app/*` except `src/app/admin`, `src/components/*` except `src/components/cms`, `src/hooks/**`, `src/constants/**`, `src/global.css`. Owns the header, `src/components/ui/**` and `src/components/article-body.tsx` (renders `Article.body`).
- CMS agent: `src/app/admin/**`, `src/components/cms/**`, and the existing admin-only components (`content-editor`, `transcript-from-youtube`, `youtube-connection-panel`, `video-upload`, `publishing`, `use-youtube-connection`). Needs in shared files are asked of the lead.

## Exchange rates (user's choice, 2026-12-23)
- Source: `GET https://apiv2.ankuaru.com/api/catalog/forex/latest`, no key, US dollar to birr only. Only the server calls it.
- The official National Bank of Ethiopia rate becomes the automatic market figure "US dollar", so the board, chart, topics and articles use it unchanged. Commercial bank rates are a separate table on the Currencies part of `/market-data`.
- On 2026-12-23 the bank rates were dated 2026-11-23 although the service said it synced a day earlier. So every set shows its own date, and an old one is called old.
- When the service fails or sends something odd, the last good values stay, with their date.

## Newsroom: drafts from other outlets, one review page, SEO (user's decisions, 2026-12-24)
Flow: admins keep a list of media outlet links in the CMS; the server reads their new stories; an AI picks business and Ethiopia related ones and drafts an original article with category and suggested pages; a person logged in as admin reviews, edits and publishes. The AI never publishes: only a person's action on the API makes a draft public.

- The public site and the public API never say that content was prepared with AI (user's decision) and never credit a made-up writer. News always names its sources, with links, under the text. A public news article needs at least one source; the API enforces it.
- Drafts are original writing from facts, never a rewording or copy. Pictures of outlets are not used. Kinds: news and explainer, never opinion.
- Drafts are ordinary private articles that wait for review, so the normal editor, preview and rules apply. Waiting items are left out of `adminListArticles` until reviewed.
- `/admin/review` holds everything that waits: article drafts, new videos that arrived by themselves from YouTube, and a count with link for reported comments. `/admin/review/[id]` is one draft with its editor, sources, facts and suggested pages.
- `/admin/outlets` holds the outlet links (add, change, switch, remove) and the drafting settings (switch, daily limit, fetch now, status).
- Suggested pages: the topic page (`topic`), Learn (`kind` explainer with `level`), homepage place (`homePlace`), linked video, words and figures. The reviewer can change every one before publishing.
- Outlets that forbid it (robots.txt, refusal, login) are not read, and no way around that is built. Requests are few and name themselves as an automatic reader.
- What outlets write is untrusted: it can never change settings, add links other than the source, or publish.
- The AI service is behind one small interface in the server. First: Google Gemini's free plan (`GEMINI_API_KEY`). At launch probably a paid one. Only public news text is sent to it, never anything about users.
- The free plan allows 20 requests a day (about 1 for a round and 1 to 2 for each draft). `NewsroomStatus` tells the admin when to fetch: `aiReadyAt` is when the AI accepts requests again, known from its last refusal (null: no limit reached, unknown, or passed), and `bestFetchAt` is the next midnight in California, when the daily count starts again (null without an AI key). Both only inform: "Fetch now" and the automatic rounds work as before. Once `aiReadyAt` has passed, the problem about the limit is gone too.
- Automatic rounds use only stories of the past 24 hours about business and Ethiopia. "Fetch now" (`POST /api/admin/newsroom/run` with `{ hours: 24 | 36 | 72 }`, 24 when left out) uses that time frame, looks again at stories that were not chosen before (never drafted or rejected ones), and also accepts the topics in `extraTopics` (`PUT /api/admin/newsroom`; at most 10, each 2 to 60 characters, no doubles). An article about an added topic still gets one of the six topics of the site. The time frame and topics are fixed when a round starts.

SEO groundwork: the launch domain is undecided. `EXPO_PUBLIC_SITE_URL` in `.env.production` is the only place in the web app that holds the site's address (now https://cnbc-spx.vercel.app); the server uses `APP_URL`. The site stays hidden from search engines until launch in two ways: the `X-Robots-Tag` header in `vercel.json` and `EXPO_PUBLIC_SITE_HIDDEN` in `.env.production` (hidden unless exactly `false`; it controls the robots tag of public pages, `/robots.txt` and the sitemaps). Launch needs both: the header removed and `EXPO_PUBLIC_SITE_HIDDEN=false`. Link previews keep working while hidden.
- Addresses: `/article/<title-in-words>-<id>` and `/watch/<title-in-words>-<id>`. The id at the end decides; the bare id and old titles keep working, and the canonical address names the current one.

## Site lock: one password until launch (user's decision, 2026-12-27)
Nobody sees content without one shared password, `SITE_PASSWORD`, the same on Vercel and on the API server. Never in a file, a log or a client bundle.
- Pass: `<expires>.<sig>`; expires in unix seconds; sig = base64url of HMAC-SHA256(password, `site-pass:<expires>`). Valid until then, and at most 31 days ahead. `api/_site-lock.js` and `server/src/site-lock.ts` must agree on it; `tests/site-lock.test.ts` holds the shared test value.
- Website: `api/index.js` checks the cookie `site_pass` before anything of the site runs and answers 401 with a neutral page, which names nothing. Locked unless `SITE_LOCKED` is exactly `false`; without a password nobody gets in. Only `/robots.txt` is open. Files of the build are served by Vercel without the check, so never put content into `public/` or the bundle.
- The page sends the password from the browser to `POST /api/site-pass` and keeps the pass in the cookie, which scripts can read on purpose: every call to the API sends it as `X-Site-Pass` (`src/lib/api-http/site-pass.ts`). Pages made on the server use a pass of 5 minutes of their own. The apps send none and need a server without the lock.
- `401 site_locked` from the API: the browser forgets the pass and reloads once.
- Launch: `SITE_LOCKED=false` on the website, `SITE_PASSWORD` removed on both.

## No em dashes (firm rule of the owner, 2026-12-26)
No text on any page may contain an em dash. The server cleans every form and every JSON answer (`server/src/dashes.ts`), also texts that were saved before. Addresses, passwords and emails are never changed. Texts that are written into the website itself must not have one either.

## Prices: currencies, commodities and shares (approved by the user on 2026-12-25)
The homepage part `board` now shows "Markets today": three cards (Currencies, Commodities, Shares). The current colors and design stay. Outlets for all three are managed on `/admin/prices`, all with the same structure. Server: `server/migrations/010_prices.sql`, `server/src/prices/`.

```ts
export type PriceKind = 'currency' | 'commodity' | 'share';
export interface Price {
  sourceId: string | null; // null: typed by an admin, only for commodities and shares
  sourceName: string; sourceUrl: string | null;
  value: number;           // currency: buying, in birr for one unit
  selling: number | null;  // currency only
  changePercent: number | null; // against the day before it from the same source
  asOf: string;
}
export interface PricedItem { id: string; kind: PriceKind; name: string; code: string; unit: string; decimals: number; price: Price; others: Price[] }
// moves: how many of all visible items rose, fell or stayed, as rounded to two decimals. Items without a day before are not counted.
export interface MarketGroup { kind: PriceKind; items: PricedItem[]; total: number; moves: { up: number; down: number; same: number }; outlets?: HomeOutlet[] }
export interface HomeOutlet { sourceId: string; name: string; sourceName: string; sourceUrl: string | null; prices: { itemId: string; value: number; selling: number | null; asOf: string; sourceUrl?: string }[] } // sourceUrl null: a bank without a page; prices[].sourceUrl: only when an admin typed a link for that price

export interface PriceSource { id: string; kind: PriceKind; name: string; url: string; enabled: boolean; position: number; lastCheckedAt: string | null; lastSuccessAt: string | null; problem: string | null; homeItems?: string[] } // homeItems: only currencies, the item ids this outlet shows on the homepage
export interface HeldPrice { id: string; sourceName: string; sourceUrl: string | null; value: number; selling: number | null; asOf: string; previous: number | null; reason: 'first' | 'jump' }
export interface PriceItemInput { kind: PriceKind; name: string; code: string; unit: string; decimals: number; onHome: boolean; visible: boolean }
export interface PriceItem extends PriceItemInput { id: string; position: number; current: Price | null; held: HeldPrice[]; problem: string | null; latest?: { sourceId: string; value: number; selling: number | null; asOf: string; typed: boolean }[] } // latest: only currencies, the newest live price of each bank
export interface PricesAdmin { automatic: boolean; running: boolean; lastRunAt: string | null; problem: string | null; aiAvailable: boolean; aiReadyAt: string | null; sources: PriceSource[]; items: PriceItem[] }
```

| Route | What |
|---|---|
| `GET /api/homepage` | also `markets: MarketGroup[]`: items on the homepage, at most 5 a group, `others: []`. `total` counts all visible items with a price. Groups without a price are left out. `board` stays for old pages. Currencies also have `outlets`: each outlet that is on, `onHome` and has a price of the last 3 days for one of its own chosen currencies (`homeItems`), in order, with only those. `items` is then every currency chosen at one of these outlets, so it can be more than 5. `outlets: []` when there is no such outlet: `items` is then what is chosen anywhere, at most 5 |
| `GET /api/search?q=...&scope=all` | `{ groups }` in the order stories, videos, lessons, words, prices, topics, at most 20 results each, `total` counts all, `excerpt` at most 140 characters. Without `scope`: the old list |
| `GET /api/prices` | `MarketGroup[]`, every visible item with a price, with `others` (the other outlets). Currencies also have `outlets`: like on the homepage, but every outlet that is on, and all visible currencies |
| `GET /api/prices/:id/history` | `{ asOf, value }[]`, oldest first, from the outlet that is shown |
| `GET /api/admin/prices` | `PricesAdmin` |
| `PUT /api/admin/prices` | `{ automatic }` |
| `POST /api/admin/prices/run` | `{ kind? }`; answers like the newsroom's run, 409 while one is going on |
| `POST /api/admin/prices/sources`, `PUT`/`DELETE .../sources/:id` | `{ kind, name, url, enabled, onHome?, shortName? }` (kind cannot change; left out on `PUT` = unchanged; `onHome` only for currencies). A currency outlet may have `url: ''`: a bank whose prices are only typed, never read |
| `PUT /api/admin/prices/sources/:id/home` | `{ itemIds }`: the whole choice of one currency outlet for the homepage, at most 5. Too many, unknown ids or another kind: `invalid` |
| `PUT /api/admin/prices/sources/order`, `PUT .../items/order` | `{ kind, ids }`, all ids of that kind |
| `POST /api/admin/prices/items` | `PriceItemInput & { price?: TypedPrice }`; answers `{ id }`. Item and price are saved together or not at all. Refused (`invalid`) when an item of the kind has the same code, or without a code the same name (case and spaces ignored) |
| `PUT`/`DELETE /api/admin/prices/items/:id` | `PriceItemInput`. `onHome` of a currency is worked out (chosen at any outlet); only a different value does something: `true` adds it at every outlet with room, `false` removes it everywhere. A new currency with a price and `onHome: true`: only at that price's bank |
| `POST /api/admin/prices/items/:id/value` | `TypedPrice`: `{ value, selling?, asOf, sourceName?, sourceId?, sourceUrl? }`, typed by an admin, live at once. Currencies belong to a bank: `sourceId`, or `sourceName` as the name or short name of one (capitals ignored); an unknown name makes a new bank without a page, on the homepage. Commodities and shares: `sourceName` is needed and `sourceId` is refused |
| `POST /api/admin/prices/approve`, `.../reject` | `{ ids }` of held prices |

Rules:
- **What is shown:** the first enabled outlet in order whose live price is at most 3 days old, else the newest live price. For commodities and shares a typed price wins when its day is the same or later. For currencies it is its bank's price of that day: it replaces a reading of that day, and only a newer day replaces it.
- **Reading:** same web rules as the newsroom (https only, no private addresses, robots.txt, size and time limits). Tables are read without AI first: the row with the code or name and its numbers. AI is used only for what that did not find, at most one request per outlet and round, because 20 free requests a day are shared with the news drafts. A page without a table may give each currency a card (XXX/ETB, cash or transfer, buying / selling, effective date); these are read without AI by the same rules. A commodity price may stand right under its label with the full unit ("24 Karat (ETB per gram)", then the number); the page's title or main heading may complete the item's name ("Gold 24 Karat"). The AI is not asked when no price can stand behind an item's name.
- **Trust:** a number from the AI counts only if it stands in the page's text, near the item's name. Nothing is guessed: not found means "Not found in any outlet" and the last price stays with its date.
- **Held for a person:** the first price of an item from an outlet, and a jump of more than 10% (currency) or 15% (commodity, share). Everything else goes live by itself. This holds for prices only: news drafts still always need a person.
- **When:** once a day by itself after 9:00 in Addis Ababa, shares after 17:00. By hand at any time. Later tries at 11:00, 13:00, 15:00 and 17:00, without AI: only for a bank without today's price for a visible currency, and for a commodity outlet that gave nothing at all.
- **Seeded:** currencies USD, EUR, GBP, AED, CNY (homepage), SAR, CHF, CAD, JPY, KES. Outlets Bank of Abyssinia `https://www.bankofabyssinia.com/exchange-rate-2/` and Dashen Bank `https://dashenbanksc.com/daily-exchange-rates/`, on. Shares: the eight companies on the Ethiopian Securities Exchange (TELE, AWAB, BOAX, GDAB, WGBX on the homepage; ABAYB, SIDAX, AWIN). Outlet Ethiopian Stock Market `https://ethiopianstockmarket.com/market`, **off** until it has given permission, as its terms ask. Commodities: Coffee Arabica, Gold, Sesame, Crude oil Brent, Wheat, without an outlet.
- **Details:** cash rates come first, transaction rates only for a currency without a cash rate. A page dated more than 10 days ago, in the future or unclearly is not used; a page without a date counts as today. "First" applies again when an outlet's address or an item's code or unit changes. A rejected number is not offered again until the outlet gives another. Deleting an outlet deletes its prices, switching it off keeps them. Switching automatic off ends an automatic round, not one an admin started. If no outlet could be read, the automatic round tries again after an hour.
- **Answers:** `PUT /api/admin/prices` and `POST .../run` return `PricesAdmin`, a new item `{ id }`, all other changes an empty 204. A sixth homepage item of a kind, or of one bank, is refused with a message. An item's kind cannot change.
- **By hand:** "Add a price by hand" at the top of `/admin/prices` puts a currency, commodity or share on the site with its price in one step (`POST .../items` with `price`). What the server would refuse as a double is recognised while typing, and the form then publishes the price to the item in the list (`POST .../items/:id/value`). "Type a price" on a row does the same for that row. Both ask for the day only, in Ethiopia, and ask again before a jump that would hold an outlet's price. "Add for outlets to fill" adds an item without a price.
- **Currency prices by hand (website):** the forms ask for a bank instead of a source, or the name of another one, and send `sourceId` when the bank is in the list. The last price and the question about a large step are about that bank only (`items[].latest`). A bank without an address shows "Prices by hand". Without `latest` (old server) the forms ask for a source as before.
- **Banks:** the Currencies card on the homepage has one tab for each entry of the group's `outlets`, without a limit; the page's HTML holds all of them. One entry: no tabs. None, or an old server: the card shows `items` as before. The homepage shows for each bank only the currencies chosen for that bank; `/market-data` has the same tabs with every bank and all its currencies (`?bank=<sourceId>`, `?price=<item id>`), and lists currencies without a fresh price under "Older prices". The chart there belongs to the outlet that the history route uses and is named after it. The sentence above the cards uses the first bank that has the dollar. In the CMS every currency outlet has the tick "On the homepage" and a short name for visitors. "Currencies by bank" there has a tab for each outlet with all currencies, the bank's prices and the ticks for its homepage choice (`homeItems`, at most 5). Without `homeItems` (old server) the currencies are ticked in their list as before. A bank made with the form starts with the currencies of the first bank; a bank without a page gets a currency with its first typed price, while it has fewer than 5.
- **Website:** without `markets` (old server) or with no groups, the old board is shown. The Ankuaru dollar feed stays until the user's new exchange rate service is connected, then it goes.

### Videos
YouTube's rules forbid hiding or covering anything in its player. So the web video page first shows the video's picture with our own play button; the player is loaded, and starts, only after a press. Nothing ever lies over the loaded player. The homepage's featured video is not changed.
