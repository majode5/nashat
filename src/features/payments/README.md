# Feature: payments

**Purpose:** Payment provider abstraction (`PaymentProvider` interface; `simulated` adapter first), transactions, deposits, refunds, settlements, payment history.

| | |
|---|---|
| Owns tables | `payments`, `refunds`, `instructor_settlements`, `financial_ledger_entries` |
| Depends on | bookings, commissions |
| Implemented in stage | 5 |

## Boundaries

- Other modules use this feature only through `@/features/payments` (client-safe) or
  `@/features/payments/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/payments/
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
