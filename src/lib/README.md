# `src/lib`

Configured **infrastructure adapters**: `db/` (server data access: PostgreSQL via `pg` or embedded PGlite; `withScope` runs each request as `anon`/`authenticated` so RLS applies — see ADR-10), `media/` (stored media path → public URL), `supabase/` clients (server = user session + RLS, browser, admin = service role for system jobs only) and `errors/` (the `AppError` model).

See [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
