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
`SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` are secrets: store them only in the
host's encrypted settings.

| Variable                  | Production value                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`            | **Required.** Supabase connection string (Session pooler, port 5432; on serverless hosts the Transaction pooler, port 6543, also works). Without it the app returns errors instead of silently using a throwaway database. |
| `SHOW_DEMO_DATA`          | Leave unset (= hidden) or `false`. Never load demo seeds into production.                                                                                                                                                  |
| `ALLOW_EMBEDDED_DATABASE` | Only for disposable previews: runs the in-memory demo database in a production build.                                                                                                                                      |

The connection role must be allowed to `set role anon` / `set role authenticated`
(true for Supabase's `postgres` role).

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
- Rate limiting on auth and messaging
- Real payment provider certified (PCI handled by the provider), legal terms & privacy policy
- Monitoring and error reporting
