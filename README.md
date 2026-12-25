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

## At launch: SEO

Until these steps are done, search engines are told to stay away.

1. Put the final address into `EXPO_PUBLIC_SITE_URL` in `.env.production`, without a slash at the end. If the variable is also set in Vercel, change it there: that value wins. The API server has its own setting for the site's address (`APP_URL`).
2. Remove the `X-Robots-Tag: noindex` header from `vercel.json`.
3. Deploy. Check that `/robots.txt` and `/sitemap.xml` show the new address, and that a page's source has no `noindex`.
4. Add the site to Google Search Console and submit `/sitemap.xml` and `/news-sitemap.xml`.

## More

- `docs/CONTRACT.md`: rules, routes, theme and who owns which files
- `supabase/README.md`: first real admin and go-live checklist
