# Feature: subscriptions

**Purpose:** Plans, add-ons, free trial, plan changes, renewal consent, course-limit enforcement.

| | |
|---|---|
| Owns tables | `subscription_plans`, `subscription_addons`, `instructor_subscriptions`, `instructor_subscription_addons`, `subscription_invoices` |
| Depends on | instructors, administration (settings), payments (billing provider) |
| Implemented in stage | 4 |

## Boundaries

- Other modules use this feature only through `@/features/subscriptions` (client-safe) or
  `@/features/subscriptions/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/subscriptions/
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
