# Development guide

## Prerequisites

- Node.js ≥ 20.9 (22 recommended, see `.nvmrc`)
- A Supabase project (cloud) **or** the Supabase CLI with Docker for a local stack
- Optional: PostgreSQL 15+ locally for `npm run test:db`

## Setup

```bash
npm install
npm run dev
```

That's all for development. With `DATABASE_URL` unset the server starts an
**embedded in-memory PostgreSQL** (PGlite, `src/lib/db/embedded-driver.ts`)
built from `database/local/supabase-stub.sql`, every migration, the reference
seeds and the demo seed (≈1.5 s at the first request). Data resets on restart.

To use a real database, copy `.env.example` to `.env.local` and set
`DATABASE_URL` (see below).

### Demo data

`database/seeds/demo/` holds fictional instructors, parents, children, 28 public
courses (plus draft/pending/suspended/expired/completed examples), bookings and
reviews. Every account has `is_demo = true`, e-mails end in `@demo.nashat.invalid`
and the UI shows a «بيانات تجريبية» badge on demo content.

| Command                                | Effect                                      |
| -------------------------------------- | ------------------------------------------- |
| `DATABASE_URL=… npm run db:demo`       | Removes, then reloads demo data             |
| `DATABASE_URL=… npm run db:demo:purge` | Removes all demo data (real data untouched) |
| `npm run demo:covers`                  | Regenerates `public/demo/covers/*.svg`      |

Visibility: `SHOW_DEMO_DATA=true|false`. Default: shown in development and on
the embedded database, hidden in production. **Never load demo data into production.**

### Accounts in development

Without `DATABASE_URL` the app uses the **local auth provider** (ADR-12):

- Register at `/register`, or sign in with a demo account (listed on `/login`):

  | Account              | E-mail                          | Password    |
  | -------------------- | ------------------------------- | ----------- |
  | Parent (with children and bookings) | `demo-201@demo.nashat.invalid` | `demo-1234` |
  | Instructor (approved, Standard trial, booking add-on) | `demo-101@demo.nashat.invalid` | `demo-1234` |
  | Instructor (Basic plan — at its 1-course limit) | `demo-111@demo.nashat.invalid` | `demo-1234` |
  | Instructor (trial ends in ~10 days) | `demo-110@demo.nashat.invalid` | `demo-1234` |
  | Instructor (pending approval — cannot submit courses) | `demo-112@demo.nashat.invalid` | `demo-1234` |
  | Administrator         | `demo-100@demo.nashat.invalid` | `demo-1234` |

- No e-mail confirmation. Password-reset e-mails are **printed in the terminal**
  running `npm run dev` (`[local-auth] ✉ …`); open the link to continue.
- Sessions end when the server restarts (unless `AUTH_SECRET` is set), like the
  in-memory database itself.
- To use the local provider with a local PostgreSQL (`DATABASE_URL` set), add
  `AUTH_PROVIDER=local`.

### Instructor dashboard in development

- Instructors open `/dashboard` (also linked from the user menu).
- Uploaded course covers are stored under `.data/uploads/` (git-ignored) and
  served from `/media/…` when the storage provider is `local` (the default
  without Supabase). Delete the folder to clear them.
- `run_maintenance()` runs every time the embedded database starts, so ended
  demo courses are already completed/expired. With PostgreSQL call it by hand
  (`select public.run_maintenance();`) or hit `/api/cron/maintenance` with
  `Authorization: Bearer $CRON_SECRET`.
- Course submissions go to `pending_approval` while the setting
  `courses.require_admin_approval` is true (approval UI arrives in Stage 6; set
  it to `false` in `app_settings` to publish directly while testing).

### Bookings and payments in development

Online payments use the **simulated provider** (no money, no card data). Try the flow:

1. Sign in as `demo-206@demo.nashat.invalid` (parent, child زين, age 8) and open the course
   "سباحة للمبتدئين" (`/courses/d0000000-0000-4000-8000-000000001001`) → **سجّل الآن**.
2. Choose the child and a payment option (full, 20% deposit, or cash) → **متابعة إلى الدفع**.
3. The simulated checkout page offers *إتمام الدفع (نجاح)* or *محاكاة رفض الدفع*. Success
   confirms the booking; a decline leaves it pending so the parent can retry within 30 minutes.
4. Sign in as `demo-101@…` (the course's instructor): `/dashboard/bookings` lists pending
   cash bookings to confirm/reject, confirmed ones to cancel (with a refund) or to record the
   cash/balance; `/dashboard/finance` shows the ledger.

The simulated page signs its outcome exactly like a provider webhook, so the same verification
code runs. To test the webhook by hand, a request without a valid `x-nashat-signature` header
must answer 403.

Demo courses with booking (course id suffix → instructor `demo-<n>`): 1001 → 101, 1003 → 102,
1005 → 103 (full), 1009 → 105, 1011 → 106, 1014 → 107, 1017 → 108, 1022 → 110. Courses 1001,
1003, 1005 and 1011 also offer a 20% deposit.

### Administration in development

Sign in as `demo-100@demo.nashat.invalid` (password `demo-1234`) and open **لوحة الإدارة** from the
account menu (`/admin`). The demo data includes something to decide on:

- a pending instructor, أنس جابر (`demo-112`) → `/admin/instructors`;
- a pending course, "مخيم روبوتات الربيع" (course 1031, instructor `demo-106`) → `/admin/courses`;
- positive instructor balances from demo payments → `/admin/finance` (record a payout with any
  reference, e.g. `BANK-001`).

Other things to try: add a city in `/admin/geography` (it appears in the search filters at once),
change the commission in `/admin/settings`, then look at `/admin/audit`.

To try the failed-refund follow-up, start the server with `SIMULATED_REFUNDS_FAIL=true`, cancel a
booking paid online from `/admin/bookings`, then use *إعادة المحاولة* / *أُعيد يدويًا* in
`/admin/finance`. Never set this outside development.

### Messages, notifications and reviews in development

- **Parent** `demo-206` (سامر بكر): the bell and messages icons in the header; `/account/messages`
  has a conversation with مركز الموج للسباحة; `/account/bookings` has a finished course
  ("سباحة للمبتدئين — الفصل الماضي") waiting for a review. "اسأل المدرّب" is on every course
  page and instructor profile (visitors get a sign-in link instead).
- **Instructor** `demo-101` (مركز الموج للسباحة): `/dashboard/messages` (reply), `/dashboard/reviews`
  (reply, report a review).
- **Administrator** `demo-100`: `/admin/messages` has a message held because it contains a phone
  number; `/admin/reviews` has a reported review. To see new messages being held, first turn on
  *تقييد مشاركة أرقام وروابط خارجية في الرسائل* in `/admin/settings`, then send a message with a
  phone number (e.g. `050-123 4567`) as `demo-206` — instructor 101 has the booking add-on.
- Reminders run when the embedded database starts and on every `/api/cron/maintenance` call;
  the demo has a parent question unanswered for 30 hours (instructor `demo-106` gets a reminder).

### Database on Supabase

The migrations live in `database/migrations` and follow Supabase CLI naming.

**Option A — Supabase CLI (recommended):**

```bash
npx supabase init                    # once; creates supabase/
rm -rf supabase/migrations && ln -s ../database/migrations supabase/migrations
npx supabase link --project-ref <ref>
npx supabase db push                 # applies migrations
psql "$DATABASE_URL" -f database/seeds/0001_reference_data.sql
```

**Option B — psql:** `DATABASE_URL=<connection string> npm run db:apply -- --seed`
(add `--demo` to also load demo data in a non-production project).

Then set in `.env.local`:

- `DATABASE_URL` — Supabase → Project Settings → Database → Connection string
  (Session pooler). The server connects with it and switches to the `anon` /
  `authenticated` roles per request, so RLS applies.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Auth, Storage).
  With `DATABASE_URL` set, sign-in uses Supabase Auth (`AUTH_PROVIDER` defaults
  to `supabase`); configure it as in DEPLOYMENT.md#supabase-auth.
- `SUPABASE_SERVICE_ROLE_KEY` only for scheduled jobs.

### Verifying the schema locally (no Supabase needed)

```bash
ADMIN_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run test:db
```

## Quality gates

`npm run check` (typecheck + lint + unit tests + integration tests on the
embedded database) and `npm run test:db` (real PostgreSQL: migrations, seeds,
demo seed idempotency, demo purge, access-control and privilege tests) must pass before every
commit; `npm run test:e2e` before every release (CI runs all three). ESLint enforces module boundaries.

Tests live next to the code (`*.test.ts[x]`, unit/jsdom) and in
`tests/integration` (node): `marketplace/` uses the embedded database and
always runs; `database/` needs `TEST_DATABASE_URL` (set by `npm run test:db`).

### End-to-end tests (Playwright)

```bash
npm run test:e2e
```

Builds the app, starts it on port 3200 as a production server with the embedded
database, demo data and E2E-only secrets (`tests/e2e/env.ts`), and runs `tests/e2e`
in Chromium at 390 × 844 (phone). Nothing external is needed; every run starts from
fresh demo data. First time on a new machine: `npx playwright install chromium`.

| Spec                   | Covers                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `public`               | Search, course and instructor pages, 404s, security headers and a fresh CSP nonce per request    |
| `access-control`       | Redirects to sign-in, each role kept in its area, no off-site redirect, cron and webhook secrets |
| `parent`               | Register → add a child → sign out/in; book, pay on the simulated checkout, confirmed            |
| `instructor`           | Create a course with a schedule and cover, submit for review; confirm a cash booking            |
| `admin`                | Every section loads; approve an instructor (audit log); settings validation                     |
| `communication`        | Held message → admin approval → delivered; new conversation; review → reply → report → hide      |
| `responsive`           | No sideways scrolling at 360, 768 and 1280 px on public and role pages                           |
| `accessibility`        | axe (WCAG 2.0/2.1 A and AA) on public and signed-in pages; serious/critical issues fail          |

Every test also fails on a browser error or console error. Demo accounts sign in
once per run (`signInDemo`), because the sign-in rate limit allows 10 attempts per
account in 10 minutes. `E2E_BASE_URL=https://… npm run test:e2e` runs the suite
against an existing deployment with demo data and local sign-in (with
`E2E_CRON_SECRET` for its cron secret) — never production.

After a build, `npm run security:bundle` checks that no server secret reached the
browser bundle. CI (`.github/workflows/ci.yml`) runs all of the above on each pull request.

## Branding

Edit `src/config/brand/brand.config.ts`:

- **Name / tagline / description** → used in UI, metadata and the logo.
- **Colors** → Tailwind tokens update automatically (`bg-primary-700`, `text-ink`, …).
  Run `npm test`: the brand test fails if a change breaks WCAG AA contrast.
- **Logo** → colors in `logo`, geometry in `logo.ts` (used by `<LogoMark>` and the favicon route).
- **Fonts** → change `typography` _and_ the imports in `src/app/fonts.ts` (fontsource packages).

The living style guide is at `/design-system` (development only).

## Adding a feature

1. Create `src/features/<name>/` with `README.md` (purpose, owned tables, dependencies).
2. Database changes: new migration file + RLS policies + DB integration tests.
3. Pure rules in `domain/` (unit-tested), inputs in `validators/`, queries in
   `repositories/`, use cases in `services/`, adapters in `actions/`.
4. Export the client-safe API from `index.ts`, server API from `server.ts`.
5. Add UI strings to `src/i18n/messages/ar.ts`.
6. Add routes under `src/app` that compose the feature's components.
7. Update `docs/` (BUSINESS_RULES, API, DATABASE, PROJECT_STATUS, CHANGELOG).

## Modifying an existing feature

- Change code only inside that feature; consumers rely on its public API — keep it
  stable or update callers in the same change.
- Never edit an applied migration; add a new one.
- Run the feature's tests plus `npm run check` and `npm run test:db`.

## Payment providers

Payments go through a `PaymentProvider` interface in `src/features/payments/providers`
(ADR-15). The `simulated` adapter is the default (`PAYMENT_PROVIDER=simulated`).
An adapter implements `createCheckout` (returns the provider reference and the URL of its hosted
page), `verifyNotification` (signature check + parsing of the webhook body) and `refund`.
To add a provider: implement the interface in a new adapter file, register it in the
provider registry, add its key to the `PAYMENT_PROVIDER` enum in `src/config/env.server.ts`,
and store credentials as server-only environment variables. Bookings do not change.

## Coding conventions

- TypeScript strict, no `any`; Zod for runtime validation.
- Money in agorot, rates in basis points, dates as `YYYY-MM-DD` strings.
- Use logical CSS utilities (`ms-*`, `pe-*`, `start-*`, `end-*`) — never `ml-`/`right-`.
- UI text comes from the message catalog, formatting from `src/utils/format`.
- Small files; one component or concern per file; document non-obvious decisions.
