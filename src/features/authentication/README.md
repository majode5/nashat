# Feature: authentication

**Purpose:** Sign-up, sign-in, sessions, password reset, and server-side role resolution (`requireUser`, `requireRole`).

| | |
|---|---|
| Owns tables | `users` (created by the `handle_new_auth_user` trigger; name/phone editable), `rate_limit_hits` (via `src/lib/rate-limit`) |
| Depends on | — |
| Implemented in stage | 3 |

## How it works

- **Providers** (`providers/`, ADR-12): `AuthProvider` interface with a Supabase
  adapter (production) and a local adapter (development: scrypt + HMAC-signed
  cookie, e-mails printed to the console). `getAuthProvider()` picks one from
  `AUTH_PROVIDER` / `DATABASE_URL`.
- **DAL** (`services/session.service.ts`): `getSession`, `getCurrentUser`
  (memoized per request; suspended/deleted → `null`) and `requireUser({ roles, next })`.
  Every page, Server Action and other feature's service calls these itself.
- **Use cases** (`services/auth.service.ts`): sign up/in/out, password reset and
  change — each rate limited first.
- **Domain:** password policy, safe `next` redirects, recovery window, roles, demo logins.
- **UI:** login/register/password forms, profile form and the header `UserMenu`.

## Boundaries

- Other modules use this feature only through `@/features/authentication` (client-safe) or
  `@/features/authentication/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/authentication/
├── components/    UI for this feature (receives data via props)
├── domain/        pure business rules — no I/O, no React, no Next.js
├── validators/    Zod schemas for every input crossing a trust boundary
├── repositories/  database access only (server-only, RLS-scoped client)
├── services/      use cases: authorization → domain rules → repositories
├── actions/       Next.js Server Actions — thin: parse input, call a service
├── index.ts       client-safe public API
└── server.ts      server-only public API (services)
```
Folders are created when first needed; empty ones are not committed.

See [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) for the layering rules.
