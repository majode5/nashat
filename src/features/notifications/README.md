# Feature: notifications

**Purpose:** In-app notifications (and later e-mail/SMS channels) emitted by other features.

| | |
|---|---|
| Owns tables | `notifications` |
| Depends on | — |
| Implemented in stage | 7 |

## How it works

- Rows are created **only by the database** — triggers on bookings, refunds, instructor
  profiles, courses, messages and reviews, plus `run_notification_jobs()` (trial and reply
  reminders, cleanup). See ADR-17. Other features never call this one to notify.
- This feature reads them (RLS: own rows), renders the text from `type` + `data` through
  `getMessages().notifications.types` (the stored title is a fallback for unknown types),
  marks them read and follows only in-app links (`safeNotificationLink`).
- UI: `HeaderInbox` (bell + messages icon), `/notifications`.

## Boundaries

- Other modules use this feature only through `@/features/notifications` (client-safe) or
  `@/features/notifications/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/notifications/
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
