# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/).

## [0.8.0] — 2026-12-06 — Stage 8: Testing & deployment

### Added

- End-to-end suite (`npm run test:e2e`, Playwright, 23 tests): visitor, parent, instructor
  and administrator journeys; access control between roles; cron and webhook secrets;
  security headers; no sideways scrolling at 360 / 768 / 1280 px; accessibility with axe
  (WCAG 2.1 AA) on public and signed-in pages. Runs on a production build with the embedded
  database — no external services.
- Content-Security-Policy with a per-request nonce (`src/lib/security`, ADR-18),
  `Cross-Origin-Opener-Policy`, HSTS in production.
- `GET /api/health` for uptime monitoring.
- Migration `20261212000100_privilege_hardening` (API roles lose `TRUNCATE`, `REFERENCES`,
  `TRIGGER` and writes on views) and `20261212000200_performance_indexes`.
- Database privilege tests (`privileges.test.ts`): allowlists of callable functions,
  `search_path` on every `SECURITY DEFINER` function, server-only functions.
- `npm run security:bundle`: fails if a server secret reaches the browser bundle.
- CI workflow (`.github/workflows/ci.yml`): checks, `npm audit`, PostgreSQL suite, build,
  E2E, bundle scan. `vercel.json` with the daily maintenance cron.
- `docs/SECURITY.md` (threat model, protections, findings); deployment guide with release
  procedure, monitoring and a pre-launch checklist; E2E guide in DEVELOPMENT.md.

### Fixed

- Accessibility: course facts list structure; header icons and the account menu now have
  names that match their visible text; hidden (instead of faded, low-contrast) booking
  fields in the course editor.
- Phone numbers and other number runs in messages keep their digit order in Arabic text
  (`BidiText`).
- The browser no longer downloads the validation library (zod) on every page.

## [0.7.0] — 2026-12-06 — Stage 7: Communication & reviews

### Added

- Messaging: "اسأل المدرّب" (course page, instructor profile, parent booking page), pages
  `/account/messages`, `/account/messages/[id]`, `/dashboard/messages`,
  `/dashboard/messages/[id]`; header icons with unread counts; auto-refresh; rate limits.
- Notifications: `/notifications` (open = mark read + follow link, mark all read); text rendered
  from type + data through the i18n catalog.
- Reviews: review form on `/account/bookings/[id]`, instructor page `/dashboard/reviews` (reply,
  report).
- Administration: `/admin/messages`, `/admin/messages/[id]` (approve / hide, lock / unlock) and
  `/admin/reviews` (hide / publish / dismiss); counts on the overview; navigation entries.
- Migration `20261211000100_communication`: notification triggers, contact-detail detection,
  conversation / message / review functions, audited moderation functions,
  `run_notification_jobs()` (trial and reply reminders, cleanup) — also run by the maintenance
  cron and on embedded start.
- Demo seed `0002_demo_communication.sql` (conversations, a held message, a reported review, a
  finished course to review). `formatDateTime()`.
- Tests: messaging / notifications / reviews domain and validators (unit), repositories on the
  embedded database, 6 PostgreSQL test groups (348 tests in total).

### Changed

- ADR-17 (notifications from triggers; held messages); API, database, business-rule,
  development, deployment and status docs. Payout decision recorded (manual, monthly).
- Parent bookings expose the instructor id (for "اسأل المدرّب"); the i18n catalog type keeps
  object-returning message functions.

## [0.6.0] — 2026-12-06 — Stage 6: Administration

### Added

- Administration dashboard `/admin` (administrators only) with sections: overview,
  instructors (`/admin/instructors`, `/admin/instructors/[id]`), courses
  (`/admin/courses`, `/admin/courses/[id]`), bookings, finance, users, categories
  (`/admin/categories`, new, edit), geography (`/admin/geography`, regions and
  cities new / edit), pricing, settings and audit log. "لوحة الإدارة" link in the
  account menu for administrators.
- Migration `20261210000100_administration`: audited `admin_*` functions
  (instructor status, course moderation, account status, categories / regions /
  cities, plans, add-on, settings, payout, instructor payment, refund retry and
  manual completion) with `assert_admin()` and before/after audit entries;
  `instructor_settlements.adjustments_agorot`.
- Administration feature: domain rules, validators, repository, services, Server
  Actions and components; `cancelBookingAsAdmin()` in the bookings feature.
- `SIMULATED_REFUNDS_FAIL` (testing only) to try the failed-refund follow-up.
- Tests: admin rules and validators (unit), admin repository on the embedded
  database, 8 PostgreSQL tests of the admin functions (319 tests in total).

### Changed

- ADR-16 (administration through audited database functions); API, database,
  business-rule, development and deployment docs.

## [0.5.0] — 2026-12-05 — Stage 5: Bookings & payments

### Added

- Booking flow: booking box on the course page (price, seats left, options),
  `/courses/[id]/book` (child with age check, full / deposit / cash, card or Bit,
  phone if missing, consent), parent pages `/account/bookings` and
  `/account/bookings/[id]` (pay again while the seat is held, cancel while pending).
- Instructor pages `/dashboard/bookings` (tabs, course filter; confirm, reject,
  cancel with refund, record cash / balance) and `/dashboard/finance` (ledger
  totals and entries); overview shows confirmed bookings and pending decisions.
- Course editor: booking settings (enable booking — requires the add-on —, allow
  cash, deposit below the price).
- Payments feature: `PaymentProvider` interface and the `simulated` provider
  (HMAC-SHA256 signed notifications, hosted page `/checkout/simulated/[id]`, no card
  data); `POST /api/payments/webhooks/[provider]`; automatic refund of payments that
  arrive after the hold expired.
- Migration `20261209000100_bookings_flow`: `course_booking_options()`,
  `create_booking()` (idempotent, row lock, snapshots), seat-sync trigger,
  `start_online_payment()`, `apply_payment_result()` (system only), refunds,
  `confirm/reject/cancel_booking()`, `record_offline_payment()`, commission earn /
  reverse with ledger entries, payment holds, booking steps in `run_maintenance()`.
- Settings `bookings.payment_hold_minutes` (30) and
  `billing.reverse_commission_on_cancel` (true); env vars `PAYMENT_WEBHOOK_SECRET`,
  `ALLOW_SIMULATED_PAYMENTS`.
- Demo data: deposits on 4 courses, parent phones, payments, commissions and ledger
  entries matching the demo bookings.
- Tests: booking domain, validators and provider signatures (unit), the booking →
  signed payment → refund flow on the embedded database, 9 PostgreSQL tests of the
  booking functions (286 tests in total).

### Changed

- Account and dashboard layouts no longer overflow on narrow screens when the menu
  has many items (also fixed the course list's tab row on mobile).
- ADR-15 (bookings and money in database functions, signed payment results); API,
  database, business-rule, deployment and development docs.

## [0.4.0] — 2026-12-05 — Stage 4: Instructor management

### Added

- Instructor dashboard `/dashboard`: overview (approval status, trial countdown,
  plan usage, courses/views/registrations), `/dashboard/courses` with status tabs
  and per-status actions, `/dashboard/courses/new` and `/dashboard/courses/[id]`
  (course editor), `/dashboard/subscription`.
- Course editor: drafts may be incomplete; weekly schedule; suggested session
  count; ₪ price; cover upload; live publication checklist; save & submit in one
  transaction. Duplicate, unpublish, archive and delete actions.
- Migration `20261208000100_instructor_management`: `course_publication_issues()`,
  `submit_course()`, `duplicate_course()`, `assert_course_quota()` (plan limit with
  row lock), trial/plan/add-on/cancellation functions, automatic `published ↔ full`,
  last-slot protection, `run_maintenance()`; listings now require a running
  trial or subscription.
- Subscriptions feature (free trial, plan change with usage check, booking add-on,
  cancel/resume).
- Storage abstraction `src/lib/storage` (Supabase Storage or local disk), image
  validation by content and WebP re-encoding with `sharp`; `/media/[...path]` route;
  `database/supabase/storage-policies.sql`.
- `/api/cron/maintenance` (Bearer `CRON_SECRET`); maintenance also runs when the
  embedded database starts. `STORAGE_PROVIDER`, `CRON_SECRET` env vars.
- Public settings helper `src/lib/settings`.
- Demo subscriptions for every approved demo instructor (incl. a Basic plan at its
  limit and a trial ending in ~10 days).
- Tests: publication domain, editor validator, storage, subscription domain,
  database pipeline (14) and instructor service flows (245 total).

### Changed

- Course status guard: instructors may only move courses to draft/archived;
  archived and completed courses are final; `submitted_at` and `status_reason`
  are protected.
- `courses.require_admin_approval` is now a public setting (shown to instructors).

### Security

- `course_publication_issues()` refuses other instructors' courses.
- Uploaded images are checked by magic bytes, size-limited, re-encoded (metadata
  stripped) and stored in the uploader's own folder; local media paths are
  whitelisted (no traversal).

## [0.3.0] — 2026-12-05 — Stage 3: User accounts

### Added

- Authentication feature with an `AuthProvider` abstraction: Supabase Auth adapter
  (production; `getClaims()`, PKCE/OTP callback) and a local development adapter
  (scrypt password hashes in `auth.users`, HMAC-signed httpOnly session cookie,
  reset links printed to the terminal). `AUTH_PROVIDER`, `AUTH_SECRET` env vars.
- Pages: `/login`, `/register` (parent / instructor or center), `/register/check-email`,
  `/forgot-password`, `/reset-password`; route `/auth/callback`; `src/proxy.ts`
  (Supabase session refresh).
- Account area: `/account` (profile, town, instructor status), `/account/children`,
  `/account/instructor` (public profile editor), `/account/security`; header user menu;
  sign-up buttons on the homepage audience cards.
- DAL: `getCurrentUser`, `requireUser` (roles, safe `next` redirects).
- Parents feature (children CRUD, home town) and instructor self-service profile.
- Migration `20261207000100_accounts_and_rate_limits`: provisioning trigger, e-mail
  sync, instructor slug generator, `rate_limit_hits` + `consume_rate_limit()`.
- `src/lib/rate-limit`, `src/lib/forms` (`FormState` for `useActionState`).
- Demo administrator and demo passwords (`demo-1234`) in the demo seed.
- Tests: auth domain, crypto, validators, provisioning/RLS, local-provider and
  account-service flows (205 total).

### Security

- Users can no longer change `users.email` directly (prevented address squatting).
- Rate limits on sign-in, sign-up, password reset and password change.

## [0.2.0] — 2026-12-05 — Stage 2: Public marketplace

### Added

- Server data access layer `src/lib/db` (scoped `anon`/`authenticated` transactions; `pg` driver;
  embedded PGlite driver built from the migrations for zero-config development and tests).
- Migration `20261206000100_marketplace_read_models`: `public_course_listings`,
  `public_instructor_profiles`, `public_reviews`, `today_il()`, `normalize_arabic()`,
  `record_course_view()`.
- Homepage search, categories, upcoming courses and cities from the database.
- `/courses` search page with filters (text, category, city, age, price, start date, days,
  rating, availability), sorting, pagination and removable filter chips.
- `/courses/[courseId]` details page and `/instructors/[slug]` profile page.
- Features: search, categories, locations, courses (cards, schedule, seats, facts, view
  tracking), instructors (contact links with consent), reviews (summary, list).
- Demo data seed + purge script, generated cover art, `db:demo`, `db:demo:purge`, `demo:covers`.
- `DATABASE_URL`, `ALLOW_EMBEDDED_DATABASE` environment variables; "تصفح الدورات" navigation.
- Arabic plural helper and localized-text helper; 51 new tests.

### Changed

- Seat and review counts now use correct Arabic plural forms (e.g. «بقي 15 مكانًا»).
- `npm test` also runs integration tests against the embedded database.
- `pg` moved to production dependencies.

## [0.1.0] — 2026-12-05 — Stage 1: Architecture & foundation

### Added

- Next.js 16 + TypeScript (strict) + Tailwind v4 project with ESLint module-boundary rules, Prettier, Vitest.
- Centralized brand configuration (`src/config/brand`): name «نشاط», palette, typography, radii, logo.
- Logo mark («ن» + ball) shared by the React component and the `/brand/logo-mark.svg` favicon route.
- Design system: Button, LinkButton, Input, Textarea, Select, Checkbox, FormField, Badge, Card,
  Alert, Avatar, Skeleton, Spinner, EmptyState, Separator, RatingStars; Logo, PriceTag;
  layout shell (header, footer, container, skip link); `/design-system` style guide.
- Full RTL Arabic foundation: locale config, typed message catalog, Arabic/₪ formatting utilities.
- Configuration modules: validated public/server env, site, navigation, platform-settings registry.
- Database schema (10 migrations): users & profiles, catalog, courses, subscriptions, settings,
  bookings, payments, commissions, refunds, settlements, append-only ledger, messaging, reviews,
  notifications, audit log; constraints, indexes, guard triggers and RLS on every table.
- Reference seed: Triangle region, 3 initial cities, 16 categories, 3 plans, booking add-on, settings.
- Supabase clients (server/browser/admin), `AppError` model, shared Zod validators.
- Tests: 65 unit/component tests, 17 PostgreSQL integration tests; local DB verification script.
- Documentation set in `docs/` and per-module READMEs.
