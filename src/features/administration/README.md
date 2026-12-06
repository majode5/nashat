# Feature: administration

**Purpose:** Admin dashboard: approvals, moderation, categories/locations, prices & commission, trial configuration, financial monitoring, statistics, audit log viewer.

| | |
|---|---|
| Owns tables | `platform_settings`, `audit_logs` (writes through `admin_*` functions; reads everything) |
| Depends on | all features through their public APIs |
| Implemented in stage | 6 |

## Boundaries

- Other modules use this feature only through `@/features/administration` (client-safe) or
  `@/features/administration/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/administration/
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

## What it does (Stage 6)

- `/admin` pages (in `src/app/(public)/admin`) for administrators only: overview, instructors,
  courses, bookings, finance, users, categories, geography, pricing, settings, audit log.
- Every change runs an audited `admin_*` database function (ADR-16); the services require the
  `admin` role first (`asAdmin`), and the database checks it again (`assert_admin()`).
- `domain/admin.ts` decides which actions to *offer* (the database enforces the same rules);
  `SETTING_FIELDS` describes how each platform setting is edited.
- Booking cancellation reuses the bookings feature (`cancelBookingAsAdmin`); refunds are executed
  with the payment provider through the payments feature.
- Business rules: [docs/BUSINESS_RULES.md#administration-stage-6](../../../docs/BUSINESS_RULES.md).

See [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) for the layering rules.
