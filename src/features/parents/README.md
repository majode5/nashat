# Feature: parents

**Purpose:** Parent profile and children management (data minimisation: first name + birth date only).

| | |
|---|---|
| Owns tables | `parent_profiles`, `children` |
| Depends on | authentication, locations |

Stage 3: `getMyChildren`, `addChild`, `updateChild`, `removeChild` (max 12; children with bookings are kept), `getMyParentSettings` / `updateMyCity`, plus the `ChildrenManager` and `ParentCityForm` components. Every service calls `requireUser({ roles: ["parent"] })` and queries as the parent (RLS).
| Implemented in stage | 3 |

## Boundaries

- Other modules use this feature only through `@/features/parents` (client-safe) or
  `@/features/parents/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/parents/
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
