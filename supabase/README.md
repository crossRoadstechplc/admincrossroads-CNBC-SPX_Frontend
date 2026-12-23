# Backend

Postgres, sign-in, video storage and one edge function (`video-url`), all run by Supabase.

## Local use

Docker must be running.

```sh
npx supabase start      # API on port 55321, database on port 55322
npx supabase db reset   # rebuild from migrations/ and seed.sql; deletes local data
npx supabase stop
```

Copy `.env.example` to `.env.local` and fill in the values from `npx supabase status`.
Local sign-ins are in `seed.sql`. To get a database page (Studio, port 55323), set `studio.enabled` to `true` in `config.jsonc` and restart.

Run the tests against the running local stack:

```sh
npm test
```

They remove what they create and refuse to run against anything but `127.0.0.1`.

## Making the first admin

Nobody can become an admin through the app.

1. Sign up in the app with your own email address, and confirm it.
2. In the Supabase dashboard, open the SQL editor and run this with your address:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com' and email_confirmed_at is not null);
```

3. It should report one changed row. Reload the app.

Set `is_admin = false` the same way to remove an admin.

## Signing in with Google

It is off until you add your own Google credentials. The app shows the Google button only when it is on.

### On this computer

1. Open <https://console.cloud.google.com/> and create a project, or choose one.
2. Go to **Google Auth Platform** (the OAuth consent screen). Enter the app name and a support email, and choose **External** as the audience. While the app is in testing, add the Google accounts you will try as **test users**; nobody else can sign in.
3. Under **Clients**, create a client of type **Web application** with exactly these values:
   - Authorized JavaScript origin: `http://localhost:8081`
   - Authorized redirect URI: `http://127.0.0.1:55321/auth/v1/callback`
4. Copy `supabase/.env.example` to `supabase/.env` and put the client ID and client secret in it. Git ignores that file. Do not send the secret to anyone or put it in the app's `.env.local`.
5. In `supabase/config.jsonc`, under `auth.external.google`, change `"enabled": false` to `true`.
6. Restart. This keeps your data, as long as you do not add `--no-backup`:

   ```sh
   npx supabase stop
   npx supabase start
   ```

7. Open the app at `http://localhost:8081` (not `127.0.0.1`) and use the Google button on the login page.

### When the site is live

1. In the Supabase dashboard's email sign-in settings, make sure **Confirm email is on**. See the warning below.
2. In Google, add the live values to the client, or better, make a separate one:
   - Authorized JavaScript origin: `https://YOUR-DOMAIN`
   - Authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
3. In the Supabase dashboard, open the Google sign-in provider, paste the client ID and secret, and turn it on.
4. In the dashboard's URL settings for sign-in, set the site URL to `https://YOUR-DOMAIN` and add the redirect URL `https://YOUR-DOMAIN/login?next=*`.
5. Publish the consent screen in Google so that people other than test users can sign in.

**Why email confirmation must be on:** Google sign-in joins an existing account that has the same email address. With confirmation off, someone could register another person's address with a password of their own, and would keep access after the real owner signs in with Google. With it on, that unconfirmed password stops working at that moment. Confirmation is off on this computer, so never use the local setup for real accounts.

## Moderation by SQL

```sql
insert into public.blocked_words (word) values ('some phrase');   -- letters, digits and spaces only
update public.profiles set is_banned = false where id = '...';    -- lift a ban
```

## How videos are protected

The `videos` bucket is private and only admins can access it directly. Everyone else asks the `video-url` function, which checks that the content is public and returns a link that works for one hour. A link handed out just before an item is made private keeps working until that hour is over.

Deleting an item, or replacing its video, also deletes the old file. A file uploaded but never saved with an item stays in the bucket until someone removes it.

## Before going live

- `config.jsonc` holds local settings. Do not run `supabase config push` without reviewing it: turn email confirmation on, and set the real site URL.
- Do not load `seed.sql` on a hosted project.
- Deploy the function as well as the migrations: `npx supabase functions deploy video-url`.
- Supabase's plan and project-wide storage settings may cap files below the bucket's 500 MB limit. Check them first.
- Rate limits and bans apply per account, and guests can get a new account by clearing their browser. Keep the per-address limit on anonymous sign-ins and consider turning on a CAPTCHA.
