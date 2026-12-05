# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/).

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
