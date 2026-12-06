# Architecture

## 1. Overview

نشاط is a **modular monolith**: one Next.js application and one PostgreSQL
database, organised internally into independent feature modules with enforced
boundaries. There are no microservices; each module could be extracted later
because it communicates only through a public API.

```
 Browser (RTL Arabic UI)
     │  HTML / RSC payloads, Server Actions
     ▼
 ┌───────────────────────────── Next.js app ─────────────────────────────┐
 │ app/ (routes, layouts)  →  features/*/components  →  components/ui    │
 │            │                                                          │
 │            ▼ Server Actions / Route Handlers (thin)                   │
 │ features/*/services   — authorization + use cases                     │
 │ features/*/domain     — pure business rules (no I/O)                  │
 │ features/*/repositories — parameterized SQL via lib/db (scoped roles)  │
 │ features/payments/providers — payment adapters (simulated → real)     │
 └────────────┬──────────────────────────────────────────────────────────┘
              ▼
 Supabase: Postgres (RLS + constraints + SECURITY DEFINER RPCs), Auth, Storage
 (local development without DATABASE_URL: embedded PGlite built from the same migrations)
```

### Data access (`src/lib/db`)

Repositories receive a `DbExecutor` and run parameterized SQL. Every request
runs inside one transaction **as a PostgreSQL API role**:

| Scope    | Role                                                               | Used for                                      |
| -------- | ------------------------------------------------------------------ | --------------------------------------------- |
| `public` | `anon`                                                             | Visitors (marketplace pages)                  |
| `user`   | `authenticated` + `request.jwt.claims.sub` (so `auth.uid()` works) | Signed-in users (Stage 3+)                    |
| `system` | connection owner (bypasses RLS)                                    | Scheduled jobs only — never a visitor request |

The role switch uses `set_config(..., true)` (transaction-local), so pooled
connections never leak identity. Because of this, **RLS applies to the app's
own queries exactly as it would to the Supabase Data API**.

Public read models (`public_course_listings`, `public_instructor_profiles`,
`public_reviews`) centralize the marketplace visibility rules in SQL; feature
repositories read them and never re-implement the rules.

## 2. Layers and dependency rules

| Layer                           | Location                                      | May depend on                                                              | Must not                                       |
| ------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| Routes                          | `src/app`                                     | features (public API), components, config                                  | contain business rules or SQL                  |
| Feature UI                      | `features/x/components`                       | `components/*`, own domain types, `i18n`, `utils`                          | fetch data directly                            |
| Server actions / route handlers | `features/x/actions`, `src/app/api`           | own services, validators                                                   | contain logic beyond parse → call → map errors |
| Services                        | `features/x/services`                         | own domain + repositories, other features' **server** APIs, `src/services` | render UI                                      |
| Domain                          | `features/x/domain`                           | `utils`, `types`                                                           | perform I/O, import React/Next/Supabase        |
| Repositories                    | `features/x/repositories`, `src/repositories` | `lib/db`, `lib/supabase`, `lib/media`                                      | contain business decisions                     |
| Generic UI                      | `src/components/ui`, `src/components/layout`  | `utils`, `i18n`, `config`                                                  | import features, services, repositories        |

Rules marked "must not" for imports are enforced by ESLint (`eslint.config.mjs`).

## 3. Module boundaries

Each feature exposes:

- `@/features/<name>` — **client-safe** API (types, domain helpers, components);
- `@/features/<name>/server` — **server-only** API (services), guarded by `server-only`.

Deep imports (`@/features/courses/domain/...` from outside `courses`) fail lint.
A feature owns its tables: only its repositories write them; other features call
its services. Each feature folder has a `README.md` listing purpose, owned
tables, dependencies and stage.

| Feature        | Responsibility                                                   |
| -------------- | ---------------------------------------------------------------- |
| authentication | sessions, sign-up/in, role resolution helpers                    |
| parents        | parent profile, children (minimal data)                          |
| instructors    | instructor/center profiles, approval state                       |
| courses        | course lifecycle, publication rules, schedules, expiry           |
| categories     | admin-managed categories, icon allow-list                        |
| locations      | regions/cities, expansion                                        |
| search         | marketplace queries & filters                                    |
| subscriptions  | plans, add-ons, trial, limits                                    |
| bookings       | registrations, availability, overbooking prevention              |
| payments       | provider abstraction, transactions, refunds, settlements, ledger |
| commissions    | commission calculation, instructor balances                      |
| messaging      | conversations, moderation, contact detection                     |
| reviews        | ratings, replies, moderation                                     |
| notifications  | in-app notifications                                             |
| administration | admin dashboard, settings, audit log                             |

## 4. Folder structure

```
.
├── database/
│   ├── migrations/      version-controlled SQL (Supabase CLI naming)
│   ├── seeds/           0001_reference_data.sql (real config); demo/ (Stage 2)
│   └── local/           Supabase stub for verifying on plain PostgreSQL
├── docs/                project documentation
├── scripts/db/          apply.sh, verify-local.sh
├── src/
│   ├── app/             routes; route-private components in _components/ _sections/
│   ├── components/
│   │   ├── ui/          design-system primitives (Button, Input, Card, …)
│   │   ├── layout/      app shell (header, footer, container, brand tokens)
│   │   └── shared/      brand-aware shared pieces (Logo, PriceTag)
│   ├── config/          brand/, i18n, env (public/server), site, navigation, platform-settings
│   ├── features/        feature modules (see above)
│   ├── i18n/            message catalogs (ar) + getMessages()
│   ├── lib/             supabase clients, error model
│   ├── services/        cross-cutting server services (audit log, rate limit, …)
│   ├── repositories/    shared data-access helpers
│   ├── hooks/ types/ validators/ utils/
└── tests/               setup/, unit/, integration/ (DB), e2e/ (Stage 8)
```

## 5. Security model

1. **Authentication** — behind an `AuthProvider` interface (ADR-12). Production:
   Supabase Auth, sessions in HTTP-only cookies via `@supabase/ssr`, identity
   from the verified JWT (`getClaims()`), cookies refreshed by `src/proxy.ts`.
   Development: the local provider (scrypt hashes in `auth.users`, HMAC-signed
   httpOnly cookie). Identity is resolved once per request by the DAL
   (`getCurrentUser`, `requireUser` in `features/authentication`), which every
   page, Server Action and service calls itself — layouts and the proxy are
   never the only gate. Suspended/deleted accounts resolve to "signed out".
2. **Authorization in depth** — every protected use case checks the role in its
   service _and_ the database enforces it again with RLS policies and guard
   triggers. The UI hiding a button is never the only protection.
3. **Write paths**
   - Simple owner-scoped data (own profile, children, course drafts) → user session + RLS.
   - Business operations (publishing, booking, payment, review, messaging) →
     `SECURITY DEFINER` Postgres functions that re-check `auth.uid()` and run in
     one transaction, or service code using the user session.
   - The service-role client (bypasses RLS) is restricted to scheduled jobs,
     webhooks and maintenance scripts.
4. **Privilege escalation guards** — triggers stop users from changing their
   role/status, instructors from approving themselves or self-publishing, and
   anyone but the system from editing counters, ratings or seats.
5. **Validation** — Zod at every trust boundary; DB constraints as the last line.
6. **Secrets** — only `NEXT_PUBLIC_*` reaches the browser; server secrets live in
   `env.server.ts` (import fails in client code).
7. **Money** — integer agorot; prices/rates snapshotted on bookings & invoices;
   append-only ledger and audit log.
8. **Privacy** — children: first name + birth date only; no raw card data ever.
9. **Headers** — a nonce-based Content-Security-Policy per request (ADR-18), `X-Frame-Options`,
   `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in
   production. Details and the Stage 8 review: [SECURITY.md](SECURITY.md).
10. **Rate limiting** — `src/lib/rate-limit`: fixed-window counters in
    `rate_limit_hits` (keys hashed, never raw e-mails/IPs), on sign-in (per IP and
    per e-mail), sign-up (per IP), password reset (per IP and e-mail) and
    password change (per user). See BUSINESS_RULES.md#accounts.
11. **Open redirects** — `?next=` is accepted only as a same-site path
    (`safeRedirectPath`).
12. **Uploads** — images only, ≤ 5 MB, identified by magic bytes, re-encoded to
    WebP with all metadata removed (ADR-14); users can write only inside their
    own storage folder; the local `/media` route serves app-generated paths only.
13. **Scheduled jobs** — `/api/cron/*` require `Authorization: Bearer <CRON_SECRET>`
    (constant-time comparison) and run in the trusted `system` scope.
14. **Payments** — the browser never reports a payment outcome. Bookings change
    only when a provider notification arrives at `/api/payments/webhooks/[provider]`
    with a valid signature (HMAC-SHA256, constant-time comparison); it is then
    applied in the `system` scope by `apply_payment_result()`, which refuses
    every other caller. Processing is idempotent (replays → `already_processed`).
    No card data is ever handled: the provider's hosted page collects it (ADR-15).
15. **Administration** — `/admin` pages and actions require the admin role; every
    change goes through an `admin_*` function that re-checks the role and writes the
    audit log (ADR-16). Administrators can't suspend their own account. The audit
    log is append-only and is not removed by the demo purge (it is the history).
16. **Database privileges** — `anon`/`authenticated` may execute only reviewed functions
    (allowlists tested in `privileges.test.ts`); money movement and jobs are server-only;
    the API roles hold no privilege that RLS cannot guard (`TRUNCATE`, writes on views).

## 6. Internationalisation

Arabic only at launch, RTL by default. Ready for Hebrew/English:
locale config in `src/config/i18n.ts`; UI strings in `src/i18n/messages/ar.ts`
(typed so other catalogs must match); DB reference data in localized JSONB
(`{"ar": …, "he": …, "en": …}`); components use logical CSS properties
(`ms-`, `pe-`, `start-`) so LTR works without changes; all formatting goes through
`src/utils/format` (Arabic with Western digits, `₪`, `Asia/Jerusalem`).

## 7. Branding

`src/config/brand/brand.config.ts` is the single source of truth for name,
palette, typography, radii and logo colors. The root layout injects them as CSS
variables; `globals.css` maps them to Tailwind tokens (`bg-primary-700`,
`text-ink`, `font-display`). The logo geometry (`logo.ts`) feeds both the React
`<LogoMark>` and the `/brand/logo-mark.svg` favicon route. A unit test enforces
WCAG AA contrast for the palette.

## 8. Architectural decisions

| #      | Decision                                                           | Rationale                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-1  | Modular monolith                                                   | One deployable keeps operations simple for a small team; boundaries keep it maintainable.                                                                                                                                                                                                                                                                                                                                                               |
| ADR-2  | Supabase (Postgres + Auth + Storage)                               | Managed auth and storage with RLS, standard Postgres underneath (no lock-in for data).                                                                                                                                                                                                                                                                                                                                                                  |
| ADR-3  | Business invariants also in the DB                                 | Overbooking, price completeness, commission consistency, append-only ledger hold even if app code has a bug.                                                                                                                                                                                                                                                                                                                                            |
| ADR-4  | Money as integer agorot, rates as basis points                     | No floating-point errors; TS `applyBasisPoints` mirrors SQL `round()`.                                                                                                                                                                                                                                                                                                                                                                                  |
| ADR-5  | Business settings in DB, not code                                  | Prices, commission, trial length editable by admins; validated by `platform-settings.ts`.                                                                                                                                                                                                                                                                                                                                                               |
| ADR-6  | Payment provider interface + simulated adapter                     | Real provider (cards, Bit) can be added without touching bookings.                                                                                                                                                                                                                                                                                                                                                                                      |
| ADR-7  | Self-hosted fonts from npm                                         | No third-party font requests (privacy), deterministic offline builds.                                                                                                                                                                                                                                                                                                                                                                                   |
| ADR-8  | No i18n library yet                                                | One locale; typed catalogs keep the door open with zero runtime cost.                                                                                                                                                                                                                                                                                                                                                                                   |
| ADR-9  | Migrations in `database/` (not `supabase/`)                        | Requested layout; Supabase CLI usage documented in DEVELOPMENT.md.                                                                                                                                                                                                                                                                                                                                                                                      |
| ADR-10 | Server data access with SQL (`pg`) + embedded PGlite for local dev | Typed, parameterized SQL over views keeps complex search fast and testable. Running each request as `anon`/`authenticated` keeps RLS in force. Without `DATABASE_URL`, an in-memory PGlite database is built from the real migrations + seeds, so `npm run dev` works with zero setup and integration tests always run. Supabase stays the platform (hosting, Auth, Storage). Production refuses the embedded DB unless `ALLOW_EMBEDDED_DATABASE=true`. |
| ADR-11 | Search state in the URL (GET forms)                                | Shareable/bookmarkable results, back button works, filters work without JavaScript.                                                                                                                                                                                                                                                                                                                                                                     |
| ADR-12 | Auth provider abstraction: Supabase (production) + local (development) | Services depend on `AuthProvider` only. Supabase Auth runs production (e-mails, confirmation, hosted security). The local provider makes `npm run dev` and the test suite work with zero setup on the embedded DB: scrypt hashes in `auth.users`, HMAC-signed session cookie, reset links printed to the terminal. Accounts are provisioned by one DB trigger for both, so sign-up behaves identically. The local provider is refused in production unless the embedded DB is explicitly allowed (throwaway previews, `AUTH_SECRET` required). |
| ADR-13 | Publication pipeline in the database | The rules that decide what parents can see live in one place: `course_publication_issues()` (requirements), `submit_course()` (approval setting, approved instructor, running trial/subscription, plan limit under a row lock so concurrent submissions can't exceed it), the status guard trigger and `run_maintenance()`. The editor mirrors the requirement list in `features/courses/domain/publication.ts` for instant feedback only. Business errors use SQLSTATE `P0001` with stable codes (`course_incomplete:<codes>`, `plan_limit_reached:<n>`), mapped to Arabic messages by the services. |
| ADR-14 | Storage abstraction: Supabase Storage (production) + local disk (development) | `src/lib/storage` exposes `storeImage()`/`removeStoredFile()`; the adapter follows `STORAGE_PROVIDER` (default: the auth provider). Supabase uploads run as the signed-in user, limited to their own folder by storage policies. Every upload is checked by magic bytes and re-encoded to WebP with `sharp` (max 1600 px, metadata incl. GPS stripped), which also neutralizes disguised files. Stored paths (`<bucket>/<user>/<uuid>.webp`, `local/…`) are resolved to URLs by `resolveMediaUrl`. |
| ADR-15 | Bookings and money in database functions; payment outcomes only from signed notifications | `create_booking()` locks the course row, re-checks every rule (parent, own child, age at course start, availability, option, duplicates) and snapshots price, deposit and commission rate; a trigger keeps `reserved_seats` in step with booking status and the capacity CHECK makes overbooking impossible. Online bookings hold a seat for `bookings.payment_hold_minutes`; expired holds are released lazily (availability/booking) and by `run_maintenance()`. Payment results are accepted only through `PaymentProvider.verifyNotification()` → `apply_payment_result()` in the system scope, so a forged redirect or client call can't confirm a booking; a payment that arrives after its hold expired is refunded automatically. Every money movement writes an append-only ledger entry. The simulated provider uses the same path (signed notifications), so replacing it with a real provider touches only one adapter. |
| ADR-16 | Administration only through audited database functions | Administrators read everything through RLS, but every change they make goes through a `SECURITY DEFINER` `admin_*` function that starts with `assert_admin()` (the caller's own role — definer rights alone grant nothing), validates the transition, and writes an `audit_logs` entry with before/after data in the same transaction. The UI offers only the actions the rules allow (`domain/admin.ts`), the services require the admin role again, and the database enforces both. Nothing is deleted: categories, regions, cities and plans are deactivated, and deactivating one that listed or pending courses use is refused. Money actions (payouts, instructor payments, manual refunds) append ledger entries; payouts record a transfer made outside the platform. |
| ADR-17 | Notifications from database triggers; messages moderated before delivery | Every event that matters to a user (booking decisions, refunds, moderation, messages, reviews) inserts its notification in the same transaction, from a trigger — so no code path can forget it, and a rolled-back change sends nothing. The text is rendered from `type` + `data` through the i18n catalog (the stored Arabic title is a fallback), so a later language switch needs no data migration. In-app only for now; e-mail/SMS will be a delivery adapter reading the same table. Messages that look like an attempt to move off the platform are stored as `flagged` and shown only to their sender and administrators until approved (row-level security, not UI filtering). |
| ADR-18 | Content-Security-Policy with a per-request nonce, set in the proxy | `src/proxy.ts` creates a random nonce for every page request and sends the policy both to Next.js (request header, so its own scripts get the nonce) and to the browser. `strict-dynamic` lets only nonce-bearing scripts and what they load run, so an injected `<script>` or inline handler does nothing. The cost is that pages are rendered per request (they already are: `force-dynamic`). Prefetch requests skip the proxy. Built by `src/lib/security/csp.ts` (unit-tested); a real payment provider's checkout origin must be added to `form-action`. |
