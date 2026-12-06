# Project status

_Last updated: 2026-12-06 — Stage 8 complete (all planned stages delivered), awaiting approval._

## Stage plan

| #   | Stage                                                                                                            | Status      |
| --- | ---------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | Architecture & foundation                                                                                        | ✅ Complete |
| 2   | Marketplace (homepage search, filters, categories, course cards & details, instructor profiles, demo data)       | ✅ Complete |
| 3   | User accounts (auth, parent/instructor accounts, RBAC, profiles, rate limiting)                                  | ✅ Complete |
| 4   | Instructor management (dashboard, course editor, validation, publication rules, limits, trial)                   | ✅ Complete |
| 5   | Bookings & payments (booking RPC, availability, deposits, provider abstraction, commissions, simulated payments) | ✅ Complete |
| 6   | Administration (dashboard, moderation, pricing/settings, finance, geography, audit log UI)                       | ✅ Complete |
| 7   | Communication & reviews (messaging, notifications, inquiries, reviews)                                           | ✅ Complete |
| 8   | Testing & deployment (E2E, security review, responsiveness, performance, deployment docs)                        | ✅ Complete |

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

## Stage 4 — delivered

- [x] Instructor dashboard: overview (approval status, trial countdown, plan usage, course/view/registration statistics), course list with status tabs and per-status actions
- [x] Course editor: create/edit drafts, weekly schedule, automatic session count, ₪ price (never "contact for price"), cover upload, live publication checklist, save & submit
- [x] Publication rules in the database (ADR-13): `course_publication_issues()`, `submit_course()` (approval setting, approved instructor, running trial/subscription, plan limit with row lock), tightened status guard, automatic full ↔ published, last-slot protection
- [x] Automatic maintenance (`run_maintenance()`, `/api/cron/maintenance`, also on embedded start): ended courses → completed/expired, incomplete listings → draft, ended trials → past due/canceled
- [x] Free trial (6 months, admin-configurable), plan change with usage check, booking add-on toggle, cancel/resume; marketplace shows only instructors with a running trial or subscription
- [x] Image storage abstraction (ADR-14): Supabase Storage (owner-folder policies) or local disk; magic-byte check, re-encoding to WebP, metadata (EXIF/GPS) stripped
- [x] Duplicate, unpublish, archive and delete courses
- [x] 245 automated tests: 163 unit, 51 embedded-DB integration, 31 PostgreSQL integration (+ a Playwright walkthrough of every instructor flow)

## Stage 5 — delivered

- [x] Booking box on the course page and booking form: own children with age check (age at course start), full payment / deposit / cash, card or Bit, phone asked once, consent for sharing the child's first name and age
- [x] `create_booking()` in one transaction (ADR-15): row lock, every rule re-checked, idempotency key against double submits, price/deposit/commission snapshots; seats follow bookings by trigger, overbooking impossible
- [x] Payment provider abstraction + simulated provider: hosted checkout page, HMAC-signed notifications, webhook route, replay-safe; online payment refused in production unless explicitly allowed
- [x] Seat hold for unpaid online bookings (30 min ⚙️), released automatically; late payments refunded automatically
- [x] Parent bookings pages (status, payment, amounts, pay again, cancel while pending)
- [x] Instructor bookings page (confirm / reject / cancel with chosen refund / record cash or balance) and finance page (ledger totals, entries); dashboard alert for pending decisions
- [x] Commission earned on confirmation, reversed on cancel/reject (⚙️ for earned ones); append-only ledger for payments, commissions and refunds; audit entries for refunds, cancellations, rejections and cash records
- [x] Course editor booking settings (requires the booking add-on)
- [x] 286 automated tests: 190 unit, 56 embedded-DB integration, 40 PostgreSQL integration (+ a Playwright walkthrough of the booking, payment, refund and finance flows)

## Stage 6 — delivered

- [x] `/admin` dashboard for administrators only (page, Server Action and database function each check the role): overview with the queues waiting for a decision, people, money and subscriptions
- [x] Instructors: approve / reject (reason) / suspend (reason) / reinstate, with profile, courses, balance and history
- [x] Courses: approve and publish (re-checks completeness, instructor approval and plan quota), return to the instructor as a draft (reason), suspend (reason), reinstate
- [x] Users: list by role and search; suspend (reason) / reactivate accounts — never one's own
- [x] Bookings: every booking with search and tabs; cancel with a chosen refund
- [x] Finance: ledger totals, instructor balances, record a payout (bank reference) or a payment received from an instructor, follow up failed refunds (retry or mark as refunded manually), recent settlements
- [x] Categories and geography: add / edit / deactivate categories, regions and cities (Arabic + optional Hebrew/English names) — a new city is available immediately, no code change; deactivating something in use is refused
- [x] Pricing (plans, booking add-on) and settings (commission, trial, approval, payment hold, messaging) — all validated and audited
- [x] Audit log viewer (filter by type, before/after data); every admin action goes through an audited database function (ADR-16)
- [x] 319 automated tests: 209 unit, 62 embedded-DB integration, 48 PostgreSQL integration (+ a Playwright walkthrough of every admin flow at 390 px)

## Stage 7 — delivered

- [x] "اسأل المدرّب" on course pages, instructor profiles and the parent's booking page (visitors get a sign-in link; only parents can start a conversation)
- [x] Messages for parents (`/account/messages`) and instructors (`/dashboard/messages`): conversation list with unread state, threads that refresh automatically, reply box, rate limits
- [x] Contact-detail detection (phone incl. Arabic-Indic digits, e-mail, links, messaging apps); when the restriction setting is on, such messages are held for moderation and visible only to their sender and administrators (RLS)
- [x] In-app notifications (header bell + `/notifications`) for booking requests/decisions/cancellations, payments, refunds, review invitations, moderation decisions, messages, reply reminders, new reviews and replies, trial-ending reminders — created by database triggers (ADR-17) and the scheduled job
- [x] Reviews: parents rate a course (1–5 + comment) once it has started; edit later; instructors reply and report; ratings recalculated automatically
- [x] Admin moderation: `/admin/messages` (approve / hide held messages, read a conversation, lock / unlock) and `/admin/reviews` (reported / hidden / all; hide with reason, publish, dismiss) — all audited; queues on the overview
- [x] 348 automated tests: 226 unit, 68 embedded-DB integration, 54 PostgreSQL integration (+ a Playwright walkthrough of every communication flow at 390 px)

## Stage 8 — delivered

- [x] End-to-end suite with Playwright: 23 tests covering every role's main journeys, access control between roles, protected job/webhook, security headers, responsiveness (360 / 768 / 1280 px) and accessibility (axe, WCAG 2.1 AA); each test also fails on browser errors
- [x] Security review (`SECURITY.md`): nonce-based CSP and extra headers; database privilege audit with allowlist tests and a hardening migration; bundle secret scan; `npm audit` clean; 5 findings, all fixed
- [x] Accessibility fixes found by axe; phone-number direction in messages
- [x] Performance: pages answer in ≈ 20–50 ms on the server and show content in ≈ 0.1–0.25 s (demo data, local); zod removed from the browser bundle; indexes for town-only search and frequent foreign keys
- [x] Deployment readiness: `/api/health`, `vercel.json` cron, CI workflow, release procedure, monitoring and pre-launch checklist (`DEPLOYMENT.md`)
- [x] 385 automated tests: 231 unit, 70 embedded-DB integration, 61 PostgreSQL integration, 23 end-to-end

## Not yet implemented (by design — later stages)

- Paid subscription billing (after the trial) and a real payment provider (before launch); until then an ended trial leaves courses unlisted (`past_due`)
- E-mail / SMS delivery of notifications (in-app only; needs a provider); instructor avatar upload and course galleries (storage is ready)
- Changing the login e-mail; account deletion requests
- Automatic bank transfers to instructors (payouts are recorded after a manual transfer) and tax invoices
- Attachments in messages, real-time push (threads refresh every 15 seconds instead)

## Open decisions (need product/legal input)

- Cancellation, refund and settlement policies (intentionally not hardcoded)
- Real payment provider (credit cards + Bit) and its legal/security requirements
- Interim booking rules chosen in Stage 5 (all easy to change): online bookings confirm automatically on payment while cash bookings need the instructor; parents cancel only pending bookings (confirmed ones via the instructor); the instructor chooses the refund amount (default: all paid online); commission earned at confirmation and reversed on cancellation (setting); 30-minute seat hold; age checked at course start
- E-mail / SMS provider for notifications (and which events deserve an e-mail or SMS)
- Whether the contact restriction should be on at launch (`messaging.contact_restrictions_enabled`, default off), and whether it should also apply to instructors without the booking add-on
- Whether parents may review a course from its first session (current rule) or only after it ends

## Decisions taken

- Payouts to instructors: manual, once a month (after Stage 6)
- Commission on cash bookings is settled through the shared instructor balance (payments received are recorded; future payouts are reduced automatically)
- Profile reactivation after suspension is a separate administrative step; the audit log is never purged
- Whether course submissions keep requiring admin approval at launch (`courses.require_admin_approval`, default: yes)
- Whether edits to an already published course need re-approval (currently: no — edits go live; administrators can suspend a course in Stage 6)
