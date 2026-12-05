# Project status

_Last updated: 2026-12-05 — Stage 1 complete, awaiting approval for Stage 2._

## Stage plan

| # | Stage | Status |
|---|---|---|
| 1 | Architecture & foundation | ✅ Complete |
| 2 | Marketplace (homepage search, filters, categories, course cards & details, instructor profiles, demo data) | ⏳ Next |
| 3 | User accounts (auth, parent/instructor accounts, RBAC, profiles, rate limiting) | Pending |
| 4 | Instructor management (dashboard, course editor, validation, publication rules, limits, trial) | Pending |
| 5 | Bookings & payments (booking RPC, availability, deposits, provider abstraction, commissions, simulated payments) | Pending |
| 6 | Administration (dashboard, moderation, pricing/settings, finance, geography, audit log UI) | Pending |
| 7 | Communication & reviews (messaging, notifications, inquiries, reviews) | Pending |
| 8 | Testing & deployment (E2E, security review, responsiveness, performance, deployment docs) | Pending |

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

## Not yet implemented (by design — later stages)

- Search, course pages, instructor profiles, demo data (Stage 2)
- Sign-up / sign-in and dashboards (Stages 3–4, 6)
- Business RPCs: publish with plan-limit check, auto-unpublish, expiry job, booking transaction (Stages 4–5)
- Payment provider adapters, settlement & refund workflows (Stage 5)
- Generated Supabase TypeScript types (Stage 2, when the first repository is written)
- E2E tests with Playwright (Stage 8)

## Open decisions (need product/legal input)

- Cancellation, refund and settlement policies (intentionally not hardcoded)
- Real payment provider (credit cards + Bit) and its legal/security requirements
- Whether course submissions keep requiring admin approval at launch (`courses.require_admin_approval`, default: yes)
