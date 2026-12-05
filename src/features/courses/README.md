# Feature: courses

**Purpose:** Course lifecycle: drafts, validation, publication rules, statuses, schedules, images, automatic expiry/unpublishing.

| | |
|---|---|
| Owns tables | `courses`, `course_schedules`, `course_images`, `course_daily_stats` |
| Depends on | categories, locations, instructors, subscriptions (limits) |
| Implemented in stage | 1 (status domain) · 2 · 4 |

## Boundaries

- Other modules use this feature only through `@/features/courses` (client-safe) or
  `@/features/courses/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/courses/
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
