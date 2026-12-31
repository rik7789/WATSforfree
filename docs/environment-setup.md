# Keys and environment setup

## Where to put values

For local development, create `.env.local` beside `package.json` in the project
root. Copy `.env.example` only if `.env.local` does not already exist, then replace
the example values. Restart `npm run dev` after changing them. `.env.example` is
a template; the app does not load it as configuration. `.env.local` is ignored by Git.

For Vercel, open the project > Settings > Environment Variables. Set the same
names for the environments you use: Production for the live site, Preview for
branch deployments, and Development for local values pulled with the Vercel CLI.
Redeploy after changing hosted variables. If you already entered working Supabase
values there, keep them; you do not need new keys for this frontend restoration.
Hosted variables are separate from this checkout's local configuration.

For the current owner-assisted rollout, `test-results/vercel-auto-refresh.env` is
an ignored local import file containing the matching sponsor token, the sponsor
enable flag and the cron bearer secret. In Vercel's **Add Environment Variable**
dialog, use **Import .env**, select that file and choose Production. Existing
Supabase URL, publishable key and site URL variables are not in the import and
remain unchanged. Save before redeploying the latest production code. Never
commit the generated file or replace an already-working cron secret blindly.

## Required for authentication

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

| Name | What it does | Where the value comes from |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Selects the Supabase project used for login and database requests. It is a URL, not a secret. | Your Supabase project's Connect dialog. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Identifies the app to Supabase. User sessions and database policies determine access. | Supabase > Settings > API Keys > publishable key, typically starting with `sb_publishable_`. |
| `NEXT_PUBLIC_SITE_URL` | Builds the email confirmation callback URL. It is a URL, not a key. | `http://localhost:3000` locally; your actual HTTPS site origin for each hosted environment. |
| `SUPABASE_ADMIN_EMAIL` (optional) | Maps the username `admin` to an existing Supabase Auth user's email. It does not grant a moderator role or bypass the password. | The email of the dedicated account you created in Supabase Auth. |

The app reads the exact name `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; a variable
named only `NEXT_PUBLIC_SUPABASE_ANON_KEY` will not be picked up by this code.
Do not use a secret key (`sb_secret_...`) or service-role key as the public key.
No service-role key or database password is required by the app.

In Supabase Authentication > URL Configuration, configure the production Site URL
and allow the callback URLs you use, including
`http://localhost:3000/auth/callback` and `https://YOUR_DOMAIN/auth/callback`.
Enable email/password login. User passwords belong in Supabase Auth, never in
environment variables or source code.

## Optional integrations retained from this branch

These are separate credentials for optional backend features. They are not extra
Supabase API keys, and they are not needed to render the restored frontend or use
email/password login. Keep unused feature switches `false` and their secrets empty.
The restored `/listings` page combines official public calendar feeds with
verified published Supabase listings. The public feeds need no additional source
API keys. See [Automatic listings and expiry](live-listings.md). The newer
backend routes, moderation pages, and migrations remain in the repository.

All secrets below belong in `.env.local` for local integration testing or in
server environment variables on the host. Never prefix them with `NEXT_PUBLIC_`.
Generate independent random secrets using your password manager or secret manager.

| Name | Purpose and matching configuration |
| --- | --- |
| `TYPEFORM_FORM_ID`, `TYPEFORM_FORM_URL` | Identify and link to your official Typeform. These are configuration values, not secrets. |
| `TYPEFORM_WEBHOOK_SECRET` | Verifies that incoming submissions were signed by your Typeform webhook. Set the same signing secret in Typeform. |
| `TYPEFORM_INGEST_TOKEN` | Authorizes the limited database function that stores pending submissions. Store its SHA-256 hex digest in `public.listing_ingest_keys.token_sha256` for provider `typeform`. |
| `TYPEFORM_FIELD_MAP` | Optional JSON field mapping, normally `{}`; not a secret. |
| `TYPEFORM_SUBMISSIONS_ENABLED` | Enables the form link on `/submit` after webhook setup and validation; defaults to `false`. |
| `IMPORTS_DB_TOKEN` | Authorizes import jobs and listing expiry in Supabase. Store its SHA-256 hex digest in `public.import_control.token_sha256`. |
| `CRON_SECRET` | Authorizes Vercel's scheduled GET requests to `/api/imports/daily` and `/api/sponsors/chef-on-call/refresh`. These refresh calendars, optional database imports, and enabled sponsor offers/photos. Page-driven public feed refresh does not need this key. |
| `IMPORTS_CRON_SECRET` | Authorizes POST requests to `/api/imports/daily`, for example from the optional Supabase scheduler. If using that scheduler, store the same value in Supabase Vault as `watsforfree_import_cron_secret`. |
| `IMPORTS_ENABLED` | Enables the import handler; defaults to `false`. Database controls and approved sources must also be configured. |
| `SPONSOR_DB_TOKEN` | Authorizes Chef On Call sponsor refresh jobs. Store its SHA-256 hex digest in `public.sponsor_control.token_sha256`. |
| `SPONSOR_CRON_SECRET` | Authorizes POST requests to `/api/sponsors/chef-on-call/refresh`. If using the optional Supabase scheduler, store the same value in Vault as `watsforfree_sponsor_cron_secret`. |
| `SPONSOR_SYNC_ENABLED` | Enables sponsor refresh; defaults to `false`. Database controls must also be configured. |

Adding secrets alone does not set up database tables, roles, approved sources, or
jobs. Follow the relevant setup guide before enabling a feature:
[Typeform and moderation](submissions-moderation.md), [imports](imports.md),
and [sponsor refresh](sponsor-offers.md). Those guides cover the required migrations
and matching database configuration. The app needs no map API key; retained map
components use OpenStreetMap tiles.

References: [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
and [Vercel environment variables](https://vercel.com/docs/environment-variables).
