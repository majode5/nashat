# API

The application exposes server logic primarily through **Next.js Server Actions**
(called from forms/components) and a small number of **Route Handlers** (for
webhooks, scheduled jobs and public assets). Supabase's auto-generated REST API is
also reachable with the anon key, which is why every table is protected by RLS.

## Conventions

- Inputs are validated with the feature's Zod schema before reaching a service.
- Services throw `AppError` (`src/lib/errors`) with a stable `code`; adapters map it to:

| `AppError.code` | HTTP | Meaning |
|---|---:|---|
| `VALIDATION_FAILED` | 400 | Invalid input (field errors in `details`) |
| `UNAUTHENTICATED` | 401 | Sign-in required |
| `FORBIDDEN` | 403 | Signed in, not allowed |
| `NOT_FOUND` | 404 | Missing or not visible to the caller |
| `CONFLICT` | 409 | Duplicate / concurrent modification |
| `BUSINESS_RULE_VIOLATION` | 422 | e.g. plan limit reached, course full |
| `RATE_LIMITED` | 429 | Too many requests |
| `CONFIGURATION_ERROR`, `INTERNAL_ERROR` | 500 | Never shown verbatim to users |
| `EXTERNAL_SERVICE_ERROR` | 502 | Payment provider etc. |

- Server actions return `Result<T>`-style objects for expected failures, so forms
  can show field errors without throwing.

## Current endpoints (Stage 1)

| Method & path | Description |
|---|---|
| `GET /brand/logo-mark.svg` | Logo mark generated from the brand config (favicon). Static, cacheable. |

## Planned (documented as each stage lands)

| Stage | Surface |
|---|---|
| 2 | Public course search & details (Server Components, read-only) |
| 3 | Auth actions: sign up (parent/instructor), sign in/out, profile update |
| 4 | Course actions: create/update draft, submit, publish (RPC), archive; trial/subscription actions |
| 5 | Booking actions (create via transactional RPC, confirm, cancel); `POST /api/payments/webhook/[provider]`; `POST /api/cron/*` (secured by `CRON_SECRET`) |
| 6 | Admin actions (approvals, moderation, settings, categories/locations) |
| 7 | Messaging, reviews and notification actions |
