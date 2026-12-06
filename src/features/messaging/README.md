# Feature: messaging

**Purpose:** Parent ↔ instructor conversations, course questions, unread state, contact-sharing detection, moderation.

| | |
|---|---|
| Owns tables | `conversations`, `messages` |
| Depends on | authentication (`requireUser`) |
| Implemented in stage | 7 |

## Boundaries

- Other modules use this feature only through `@/features/messaging` (client-safe) or
  `@/features/messaging/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## How it works

- Parents start conversations (`start_conversation`), both sides reply (`send_message`); the
  database checks participation, locks, length and, when the contact restriction is on,
  holds messages with contact details (`flagged`, visible to the sender and admins only — RLS).
- Opening a thread marks it read (`mark_conversation_read`); unread counts drive the header icon.
- Recipients are notified by a database trigger (`messages_notify`), not by this feature.
- Administrators approve / hide held messages and lock conversations (audited).
- Pages: `/account/messages[/id]`, `/dashboard/messages[/id]`, `/admin/messages[/id]`;
  "اسأل المدرّب" via `AskInstructorCta`.

## Internal structure

```
features/messaging/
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
