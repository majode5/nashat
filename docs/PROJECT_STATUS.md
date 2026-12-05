# Project status

_Last updated: 2026-12-05 — Stage 3 complete, awaiting approval for Stage 4._

## Stage plan

| #   | Stage                                                                                                            | Status      |
| --- | ---------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | Architecture & foundation                                                                                        | ✅ Complete |
| 2   | Marketplace (homepage search, filters, categories, course cards & details, instructor profiles, demo data)       | ✅ Complete |
| 3   | User accounts (auth, parent/instructor accounts, RBAC, profiles, rate limiting)                                  | ✅ Complete |
| 4   | Instructor management (dashboard, course editor, validation, publication rules, limits, trial)                   | ⏳ Next     |
| 5   | Bookings & payments (booking RPC, availability, deposits, provider abstraction, commissions, simulated payments) | Pending     |
| 6   | Administration (dashboard, moderation, pricing/settings, finance, geography, audit log UI)                       | Pending     |
| 7   | Communication & reviews (messaging, notifications, inquiries, reviews)                                           | Pending     |
| 8   | Testing & deployment (E2E, security review, responsiveness, performance, deployment docs)                        | Pending     |

## Stage 1 — delivered

- [x] System requirements and architecture (`ARCHITECTURE.md`)
- [x] Folder structure and module boundaries (lint-enforced; README per module)
- [x] Database schema: 28 tables, enums, constraints, indexes, guard triggers, RLS (`DATABASE.md`)
- [x] Reference data seed (cities, categories, plans, add-on, settings)
- [x] Tech stack configured (Next.js 16, TS strict, Tailwind v4, Supabase clients, Zod 4, Lucide, Vitest)
- [x] Brand identity in one config module; logo; design tokens; WCAG AA contrast test
- [x] Reusable UI components and `/design-system` style guide
- [x] RTL Arabic foundation, i18n-ready structure, ₪/date formatting
- [x] 82 automated tests (65 unit/component, 17 database integration)

## Stage 2 — delivered

- [x] Data access layer (`src/lib/db`): `pg` for PostgreSQL/Supabase, embedded PGlite for zero-config development; every request runs as `anon`/`authenticated` so RLS applies (ADR-10)
- [x] Marketplace read models: public course/instructor/review views, Arabic search normalization, view counter
- [x] Homepage: search form, categories with live counts, courses starting soon, cities
- [x] `/courses`: text search + 10 filters, 5 sort orders, active-filter chips, pagination, mobile filter drawer; URL-driven, works without JavaScript
- [x] Course cards and course details (facts, weekly schedule, seats, price per session, instructor, reviews, related courses, working contact links)
- [x] Instructor/center profiles (stats, bio, contact with consent, courses, rating distribution, reviews)
- [x] Demo data: 12 instructors, 37 courses (28 public), 31 bookings, 10 reviews; illustrated covers; badged; purge/reload commands
- [x] Arabic plural forms (`Intl.PluralRules`), localized JSONB helper
- [x] 133 automated tests (96 unit/component, 20 embedded-DB integration, 17 PostgreSQL integration)

## Stage 3 — delivered

- [x] Auth provider abstraction (ADR-12): Supabase Auth for production, local provider (scrypt + signed cookie) for zero-config development and tests
- [x] Sign-up as parent or instructor/center, sign-in, sign-out, e-mail confirmation support, forgot/reset password (single-use links), change password
- [x] Accounts provisioned by a database trigger; admin role never self-service; login e-mail locked against squatting
- [x] Server-side RBAC: `getCurrentUser` / `requireUser` in every page, action and service, plus RLS and guard triggers
- [x] Account area: profile, parent's town, children (add/edit/delete, data minimisation), instructor profile editor with approval status, password change; header user menu
- [x] Rate limiting (sign-in, sign-up, reset, password change), open-redirect protection
- [x] Demo logins (`demo-1234`) incl. a demo administrator
- [x] 205 automated tests: 142 unit, 46 embedded-DB integration, 17 PostgreSQL integration (+ a Playwright walkthrough of every account flow)

## Not yet implemented (by design — later stages)

- Instructor dashboard and course editor (Stage 4); admin dashboard incl. instructor approval (Stage 6)
- Avatar/cover uploads (Supabase Storage, with the course editor in Stage 4)
- Changing the login e-mail; account deletion requests
- Business RPCs: publish with plan-limit check, auto-unpublish, expiry job, booking transaction (Stages 4–5)
- Payment provider adapters, settlement & refund workflows (Stage 5)
- Booking and "ask the instructor" buttons — intentionally absent until Stages 5 and 7 (no placeholder buttons)
- E2E tests with Playwright (Stage 8)

## Open decisions (need product/legal input)

- Cancellation, refund and settlement policies (intentionally not hardcoded)
- Real payment provider (credit cards + Bit) and its legal/security requirements
- Whether course submissions keep requiring admin approval at launch (`courses.require_admin_approval`, default: yes)
