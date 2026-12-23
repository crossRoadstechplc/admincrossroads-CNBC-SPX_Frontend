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

- Header: white masthead with one brand mark and no text beside it, then a full-width navy navigation bar with white bold links and an amber underline on the current one. Only links that go somewhere real.
- Front page: one large lead story, a "Latest" column of headlines split by hairlines, then a "More videos" grid.
- Section titles: bold navy with a thick navy rule above and a short amber segment at its left.
- Headlines: heavy, tight, near-black, turning link blue `#005594` on hover. Metadata small and grey.
- Watch page: player on a full-width navy band; article below with a "More videos" rail on desktop.
- Square corners (0-2px), hairline dividers in place of bordered cards, compact spacing, light theme only.
- No made-up market data, tickers, categories, bylines or "live" labels. 

### Logos (CNBC Africa Logo Usage Guide v01, August 2026)
- The brand mark is two separate, unaltered images side by side: `assets/images/spx-logo.png`, then `assets/brand/cnbc-africa-1c.png` (529x288, the one-colour version meant for partner lock-ups). Never merge them into one graphic.
- CNBC Africa logo: at least 32px high; white background; no recolouring, effects, cropping, stretching or text beside it.
- Clear space on all four sides of it: at least 0.45 x its height (the width of its C), and preferably more. No line, text, button or edge inside that space.
- The PNG was taken from the guide. Replace it with the supplied `CNBC_AFRICA_LOGO_1C_RGB.svg` before launch.
- The guide says to confirm in writing with the licensor that the Africa logo is released before any external use.

## Content expansion: sections, homepage and CMS (approved by the user on 2026-12-23)
Mobile work is on hold. Section ideas came from Bloomberg's categories; the user asked that its layout is NOT copied. Keep the SPX and CNBC Africa brand rules above.

- Sections: Markets, Economics, Finance, Industries, Technology, Policy, Opinion, Explainers (public name "Learn"), Video, plus Market data. Later: calendar, newsletter, podcasts, events.
- Idea behind every page: watch, read, understand. A topic links its video, its article and its explainer.
- Navigation: News (the six news sections), Market data, Learn, Opinion, Video, search.
- Homepage, top to bottom: stage (featured video chosen in the CMS, muted, looping between a start and end time, with sound and pause; headline and button beside it, never over the YouTube player; three next videos); the board (market figures with time and source); "Today in five" beside the top story; "Follow the money" (six topics, each showing one video, one article, one explainer); "Start here" learning path; voices; video shelf.
- Stage fallback: newest public video. Reduced motion or data saving: still picture with a play button.
- Topic page: navy band with its key figures, lead, stories, "New to ...?" explainers, topic videos. Article page: short version, text, words to know, the numbers, where next, then like, share, comments. Market data: tabs, chart, table, source and time always shown. Learn: three levels in order and a word list.
- CMS: homepage manager (slots, order, show or hide, preview, publish), articles, videos, market data, learn, writers, comments.
- Temporary content is original and marked "Sample", market figures included. Nothing is copied from Bloomberg or CNBC.
- Data: articles share likes, shares, comments and moderation with videos, so their ids work with the same calls. Video lists and `/watch` never return articles, and article calls never return videos. Private rules are the same for both. Public articles need a title, summary and body; news and explainers also need a topic; explainers need a level.
- Pictures are https addresses for now, because there is no file storage yet. Without one, the app draws its own topic picture.
- Only admins manage content. Separate writer and editor logins are undecided.

Routes, public: `/` homepage, `/topic/[slug]`, `/article/[id]`, `/learn`, `/opinion`, `/videos`, `/watch/[id]`, `/market-data`, `/search`, `/login`.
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
