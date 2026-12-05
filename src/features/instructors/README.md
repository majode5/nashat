# Feature: instructors

**Purpose:** Instructor/activity-center public profiles, onboarding, approval state, contact visibility.

| | |
|---|---|
| Owns tables | `instructor_profiles` |
| Depends on | authentication, locations, reviews (rating cache) |

Stage 3 adds the instructor's own profile editor: `getMyInstructorProfile` / `updateMyInstructorProfile` (instructor role only, unique slug, status untouched — guarded by the database) and `InstructorProfileForm`.
| Implemented in stage | 2–4 |

## Boundaries

- Other modules use this feature only through `@/features/instructors` (client-safe) or
  `@/features/instructors/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/instructors/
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
