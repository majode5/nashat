# Feature: reviews

**Purpose:** Ratings and reviews, instructor replies, moderation, rating caches.

| | |
|---|---|
| Owns tables | `reviews` |
| Depends on | authentication (`requireUser`) |
| Implemented in stage | 7 |

## How it works

- Public reads go through the `public_reviews` view (privacy-preserving reviewer name).
- Parents write / edit their review from the booking page (`submit_review`, allowed once the
  course has started); instructors reply and report (`reply_to_review`, `report_review`);
  administrators hide / publish / dismiss reports (`admin_moderate_review`, audited).
- Rating caches on courses and instructors are refreshed by a trigger; notifications too.

## Boundaries

- Other modules use this feature only through `@/features/reviews` (client-safe) or
  `@/features/reviews/server` (server-only). Deep imports are rejected by ESLint.
- Only this feature's repositories write to the tables it owns. Other features
  call its services instead.

## Internal structure

```
features/reviews/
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
