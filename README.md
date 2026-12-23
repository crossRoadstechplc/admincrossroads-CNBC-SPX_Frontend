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

## More

- `docs/CONTRACT.md`: rules, routes, theme and who owns which files
- `supabase/README.md`: first real admin and go-live checklist
