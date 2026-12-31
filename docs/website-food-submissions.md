# Website food submissions

Visitors can use `/submit` without signing in. The form validates food details,
Toronto dates, address, source link and conditions. Candidates enter the existing
private moderation queue with `origin=website`; no public listing is created at
intake. Optional contact details remain private. An admin opens `/admin`, reviews
the candidate, confirms the offer and approves or rejects it using the existing
review editor. Approved offers use the existing listings feed and expiry rules.

Apply `supabase/migrations/202612310011_website_food_submissions.sql` after the
existing migrations. Intake is limited to 200 new website candidates per hour
across the site; identical requests within a day are deduplicated. Anonymous
database callers cannot read the inbox or publish candidates.

For the requested login, copy `.env.example` to `.env.local`, configure the
Supabase public URL/key, choose `ADMIN_USERNAME` and `ADMIN_PASSWORD`, and temporarily supply `SUPABASE_SERVICE_ROLE_KEY` from
the same project's settings. Run `npm run setup:admin`. This explicitly creates
a dedicated Supabase account, grants its `listing_admins` role, and writes a
random provider password to the ignored `.env.local`. It leaves existing accounts'
passwords unchanged. Remove the service role key after setup.

If setup reports that the account is ready but its role could not be saved, a
database owner can run this in Supabase SQL Editor, replacing the email with the
configured `SUPABASE_ADMIN_EMAIL`:

```sql
insert into public.listing_admins(user_id)
select id from auth.users where email = 'YOUR_ADMIN_EMAIL'
on conflict(user_id) do nothing;
```

Use the configured `ADMIN_USERNAME` and `ADMIN_PASSWORD` at `/login`.
These are server-only variables; the generated
`SUPABASE_ADMIN_PASSWORD` is a separate Supabase credential. The application
exchanges the website credentials on the server and then uses normal Supabase
sessions. Every admin read/action and database moderation RPC still checks the
admin role. Changing a username alone cannot grant admin access.

For deployment, apply the migration to that database and set the four server-only
admin variables (`ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SUPABASE_ADMIN_EMAIL`,
`SUPABASE_ADMIN_PASSWORD`) along with the existing public Supabase configuration.
Restart or redeploy after changing environment variables. No service role key is
needed by the running website. Keep actual admin credentials in ignored local
configuration and deployment secrets, outside tracked examples and documentation.

This direct website flow supersedes the Typeform-only public submission setup in
`submissions-moderation.md`. The optional Typeform webhook continues to work.
