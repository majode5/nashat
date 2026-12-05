# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/).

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
