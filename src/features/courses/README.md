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
## Stage 4 — instructor side

- `domain/publication.ts` mirrors `course_publication_issues()` (the database is
  authoritative; the TypeScript copy drives the editor checklist) and defines
  which actions each status allows (`courseCapabilities`).
- `validators/course-editor.ts`: draft-friendly editor schema (only the title is
  required; everything entered must be valid).
- `services/course-editor.service.ts`: save (one transaction incl. schedule and
  optional submission), submit, duplicate, unpublish, archive, delete. Runs as
  the instructor, so RLS and the guard trigger apply too.
- `components/course-editor.tsx`, `own-course-list.tsx`,
  `course-command-button.tsx` power `/dashboard/courses`.

Folders are created when first needed; empty ones are not committed.

See [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) for the layering rules.
