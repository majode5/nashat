# Feature: bookings

**Purpose:** Registration flow, availability, duplicate/overbooking prevention (DB transactions), approval/cancellation.

## What lives here (Stage 5)

| Layer | Contents |
|---|---|
| `domain/booking.ts` | statuses, payment options, age rule (`ageForCourse`), `paymentSplit`, hold expiry, which actions a parent / instructor is offered, list tabs |
| `validators/booking.ts` | booking form (child, option, card/Bit, notes, phone if missing, consent, idempotency key), pay again, instructor commands (refund in ₪ → agorot) |
| `repositories/` | calls the database functions `course_booking_options`, `create_booking`, `confirm_booking`, `reject_booking`, `cancel_booking`, `record_offline_payment`; parent / instructor read models |
| `services/` | `bookCourse` (rate limited, saves a missing phone, then starts online payment), parent list/detail/pay/cancel, instructor list/counts, `runInstructorCommand` (executes refunds via payments) |
| `actions/` | form actions for booking, paying, canceling and instructor decisions (redirect with `?done=` / `?payment=`) |
| `components/` | `BookingCta` (course page), `BookingForm`, `ParentBookingCard`, `InstructorBookingCard`, `BookingCommandForm`, status badges |

Pages: `/courses/[id]/book`, `/account/bookings`, `/account/bookings/[id]`, `/dashboard/bookings`.
Every rule is enforced again inside the database functions; the domain copies only decide
which buttons to show. See [docs/BUSINESS_RULES.md](../../../docs/BUSINESS_RULES.md#bookings).

| | |
|---|---|
| Owns tables | `bookings` |
| Depends on | courses, parents, commissions, payments |
| Implemented in stage | 5 |

## Boundaries

- Other modules use this feature only through `@/features/bookings` (client-safe) or
  `@/features/bookings/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/bookings/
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
