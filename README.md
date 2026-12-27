# CNBC-SPX

SPX video site: one Expo codebase for web now, Android and iOS next. Backend is Supabase.

## Run it locally

Needs Node and Docker Desktop.

1. `npm install`
2. `npx supabase start` (database, login, video storage)
3. Copy `.env.example` to `.env.local` and fill it in, if you don't have one
4. `npm run web`, then open http://localhost:8081

Local test logins are at the top of `supabase/seed.sql`. They exist only in the local database.

## Checks

`npm run typecheck`, `npm run lint`, `npm test` (needs step 2)

## Password for the whole site

Until launch the website and the API answer nobody without one shared password. The free plans are enough for it.

1. Choose a password of at least 10 characters. It is typed by people and guessed by machines, so take a long one that is used nowhere else.
2. Set it as `SITE_PASSWORD` in Vercel (Settings, Environment Variables, for Production and Preview, not prefixed with `EXPO_PUBLIC_`) and with the same value on the API server. Never put it in a file here.
3. Deploy both. Until the website has the password, it shows "This site is not open yet." to everyone.

A visitor enters it once and is let in for 30 days on that device. To end that for everyone, change the password in both places. When the page says "The password is not set up correctly yet.", the two values differ, or the server has none. `/robots.txt` stays open. So do the files of the build (code, fonts and logo images), which hold no articles, prices or other content. Shared links show no preview while the lock is on.

`npm run web` has no lock and sends no password, so use it with a local API without `SITE_PASSWORD`.

At launch: set `SITE_LOCKED=false` in `.env.production` (and in Vercel, if it is set there), remove `SITE_PASSWORD` from Vercel and the API server, and deploy both.

## At launch: SEO

Until these steps are done, search engines are told to stay away.

1. Put the final address into `EXPO_PUBLIC_SITE_URL` in `.env.production`, without a slash at the end. If the variable is also set in Vercel, change it there: that value wins. The API server has its own setting for the site's address (`APP_URL`).
2. Do both: remove the `X-Robots-Tag` header from `vercel.json`, and set `EXPO_PUBLIC_SITE_HIDDEN=false` in `.env.production`. If the variable is also set in Vercel, change it there too.
3. Deploy. Check that `/robots.txt` and `/sitemap.xml` show the new address, and that a page's source has no `noindex`.
4. Check that the password is gone too (see above).
5. Add the site to Google Search Console and submit `/sitemap.xml` and `/news-sitemap.xml`.

## More

- `docs/CONTRACT.md`: rules, routes, theme and who owns which files
- `supabase/README.md`: first real admin and go-live checklist
