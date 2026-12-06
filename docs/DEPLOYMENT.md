# Deployment

> Full deployment hardening is part of Stage 8; this document records the plan
> and the requirements already built into the foundation.

## Target setup

| Component                 | Recommendation                                                              |
| ------------------------- | --------------------------------------------------------------------------- |
| Web app                   | Vercel (or any Node.js 20+ host running `npm run build && npm start`)       |
| Database / Auth / Storage | Supabase (EU region for proximity to Israel)                                |
| Scheduled jobs            | Vercel Cron or Supabase `pg_cron`, calling `/api/cron/*` with `CRON_SECRET` |

## Environments

Separate Supabase projects for **staging** and **production**. Production must set
`SHOW_DEMO_DATA=false` and leave `ENABLE_DESIGN_SYSTEM_PAGE` unset.

## Environment variables

See `.env.example`. `NEXT_PUBLIC_*` values are public. `DATABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` and `PAYMENT_WEBHOOK_SECRET` are secrets: store them only in the
host's encrypted settings.

| Variable                  | Production value                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`            | **Required.** Supabase connection string (Session pooler, port 5432; on serverless hosts the Transaction pooler, port 6543, also works). Without it the app returns errors instead of silently using a throwaway database. |
| `SHOW_DEMO_DATA`          | Leave unset (= hidden) or `false`. Never load demo seeds into production.                                                                                                                                                  |
| `ALLOW_EMBEDDED_DATABASE` | Only for disposable previews: runs the in-memory demo database in a production build.                                                                                                                                      |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Required** for sign-in (Supabase Auth). Public values. |
| `NEXT_PUBLIC_SITE_URL`    | **Required.** The public https origin; used in confirmation and password-reset links. |
| `AUTH_PROVIDER`           | Leave unset (= `supabase` when `DATABASE_URL` is set). `local` is refused in production except on the embedded preview database. |
| `AUTH_SECRET`             | Not used with Supabase. Required (≥ 32 chars) only for a throwaway preview running the local provider. |
| `STORAGE_PROVIDER`        | Leave unset (= `supabase` with Supabase Auth). `local` writes to the server's disk — not durable on serverless hosts. |
| `CRON_SECRET`             | **Required** (≥ 16 chars, random). Without it `/api/cron/maintenance` answers 503 and ended courses/trials are not settled (search still hides ended courses by date). |
| `PAYMENT_PROVIDER`        | `simulated` (the only adapter so far). |
| `ALLOW_SIMULATED_PAYMENTS` | Leave unset in production: the simulated provider takes no real money, so online options are hidden and only cash bookings are offered. Set `true` only on demo/preview deployments. |
| `PAYMENT_WEBHOOK_SECRET`  | ≥ 32 random chars. Signs/verifies payment notifications; required (with `ALLOW_SIMULATED_PAYMENTS`) for online payments in a production build. In development a random per-process secret is used. |
| `SIMULATED_REFUNDS_FAIL`  | Testing only — makes every simulated refund fail (to try the admin follow-up). Never set in production. |

The connection role must be allowed to `set role anon` / `set role authenticated`
(true for Supabase's `postgres` role).

## Supabase Auth

1. **Authentication → Providers → Email:** enabled; "Confirm email" on
   (recommended). Minimum password length 8 (the app enforces 8–72 with letters
   and digits).
2. **Authentication → URL Configuration:** Site URL = `NEXT_PUBLIC_SITE_URL`;
   add `https://<domain>/auth/callback` to the redirect allow-list (and preview
   domains if used).
3. **E-mail templates** (Arabic texts recommended). The default
   `{{ .ConfirmationURL }}` links work. To avoid the extra hop, use
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup&next=/account`
   (confirm signup) and
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
   (reset password).
4. **SMTP:** configure a real SMTP provider before launch (Supabase's built-in
   sender is heavily rate limited).
5. Accounts are created by the `on_auth_user_created` trigger (migration
   `20261207000100`), so apply migrations before enabling sign-up. Create the
   first administrator by promoting an account in SQL:
   `update public.users set role = 'admin' where email = '…';`
6. The app's own rate limits apply in addition to Supabase's auth rate limits.

## Supabase Storage (course covers)

Run `database/supabase/storage-policies.sql` once per project (SQL editor). It
creates the public `course-images` and `avatars` buckets (WebP only, 5 MB) and
policies that let a signed-in user upload/delete only inside their own folder.
Uploads go through the app (validated and re-encoded on the server) with the
user's session — the service-role key is not used for uploads.

## Scheduled maintenance

Call `/api/cron/maintenance` once a day (shortly after midnight Israel time)
with `Authorization: Bearer <CRON_SECRET>`. On Vercel, add to `vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/maintenance", "schedule": "15 22 * * *" }] }
```

(Vercel sends the `CRON_SECRET` header automatically; 22:15 UTC ≈ 00:15/01:15 in
Israel.) Any other scheduler can `POST` the same URL. The job is idempotent.

Since Stage 5 the job also releases expired payment holds and settles bookings of
ended courses. Holds are also released whenever someone opens a course's booking
options, so a daily run is enough; an hourly run (`"0 * * * *"`, where the plan
allows it) keeps seat counts tidy for courses nobody is viewing.

Since Stage 7 the same call also runs `run_notification_jobs()`: trial-ending reminders,
reply reminders to instructors and cleanup of old read notifications. Reply reminders are only
as timely as the job: with a daily run, a reminder arrives up to a day after
`messaging.response_reminder_hours`; run it hourly if that matters.

## Payment notifications (webhook)

Providers send payment results to `POST <NEXT_PUBLIC_SITE_URL>/api/payments/webhooks/<provider>`
(e.g. `/api/payments/webhooks/simulated`). The route verifies the signature before
recording anything, answers 403 on a bad signature and is safe to retry. Bookings are
never confirmed from the browser redirect alone. When a real provider is added, register
this URL in its dashboard and store its signing secret in the host's encrypted settings.

## Database releases

1. Run `npm run test:db` in CI.
2. Apply migrations with `supabase db push` (or `npm run db:apply`) **before**
   deploying code that depends on them.
3. Run the reference seed once per environment (idempotent).
4. Never load demonstration seeds into production.

## Backups

Enable Supabase daily backups and Point-in-Time Recovery on production. Test a
restore before launch. Financial tables are append-only/snapshotted, so a restore
never needs to "recompute" history.

## Pre-launch checklist (Stage 8)

- Security review (RLS audit, dependency audit, headers/CSP)
- Rate limiting on messaging (auth is rate limited since Stage 3)
- Real payment provider certified (PCI handled by the provider), legal terms & privacy policy
- Monitoring and error reporting
