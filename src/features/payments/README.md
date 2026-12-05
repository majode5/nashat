# Feature: payments

**Purpose:** Payment provider abstraction (`PaymentProvider` interface; `simulated` adapter first), transactions, deposits, refunds, settlements, payment history.

## What lives here (Stage 5)

| Layer | Contents |
|---|---|
| `providers/` | `PaymentProvider` interface (`createCheckout`, `verifyNotification`, `refund`); the `simulated` adapter (HMAC-SHA256 signed notifications, no card data); `isOnlinePaymentAvailable()` (refuses the simulated provider in production unless explicitly allowed) |
| `repositories/` | `start_online_payment`, `attach_payment_reference`, `apply_payment_result` (system), refunds (`open_system_refund`, `complete_refund`), instructor ledger totals and entries |
| `services/` | `beginOnlinePayment` → provider checkout URL; `processPaymentNotification` (verify signature → apply as system → auto-refund a late payment); `executeRefund`; simulated checkout page; `getMyFinance` |
| `components/` | `SimulatedCheckoutForm`, `FinanceOverview` |

Routes: `/checkout/simulated/[paymentId]`, `POST /api/payments/webhooks/[provider]`, `/dashboard/finance`.
Adding a real provider = one adapter implementing `PaymentProvider` + its key in
`getProviderByKey` (ADR-15 in [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)). Settlements/payouts: Stage 6.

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
