# `src/lib`

Configured **infrastructure adapters**: `db/` (server data access: PostgreSQL via `pg` or embedded PGlite; `withScope` runs each request as `anon`/`authenticated` so RLS applies — see ADR-10), `media/` (stored media path → public URL), `supabase/` clients (server = user session + RLS, browser, admin = service role for system jobs only, `proxy.ts` = session refresh) `errors/` (the `AppError` model), `rate-limit/` (hashed fixed-window counters for auth endpoints), `settings/` (validated public platform settings with safe fallbacks), `storage/` (image validation + WebP re-encoding and the Supabase/local file storage adapters — ADR-14) and `forms/` (`FormState` contract between Server Actions and `useActionState` forms).

See [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
