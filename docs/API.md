# API

The application exposes server logic primarily through **Next.js Server Actions**
(called from forms/components) and a small number of **Route Handlers** (for
webhooks, scheduled jobs and public assets). Supabase's auto-generated REST API is
also reachable with the anon key, which is why every table is protected by RLS.

## Conventions

- Inputs are validated with the feature's Zod schema before reaching a service.
- Services throw `AppError` (`src/lib/errors`) with a stable `code`; adapters map it to:

| `AppError.code`                         | HTTP | Meaning                                   |
| --------------------------------------- | ---: | ----------------------------------------- |
| `VALIDATION_FAILED`                     |  400 | Invalid input (field errors in `details`) |
| `UNAUTHENTICATED`                       |  401 | Sign-in required                          |
| `FORBIDDEN`                             |  403 | Signed in, not allowed                    |
| `NOT_FOUND`                             |  404 | Missing or not visible to the caller      |
| `CONFLICT`                              |  409 | Duplicate / concurrent modification       |
| `BUSINESS_RULE_VIOLATION`               |  422 | e.g. plan limit reached, course full      |
| `RATE_LIMITED`                          |  429 | Too many requests                         |
| `CONFIGURATION_ERROR`, `INTERNAL_ERROR` |  500 | Never shown verbatim to users             |
| `EXTERNAL_SERVICE_ERROR`                |  502 | Payment provider etc.                     |

- Server actions return `Result<T>`-style objects for expected failures, so forms
  can show field errors without throwing.

## Current surface (Stage 2)

### Pages (Server Components, read-only, visitor scope `anon`)

| Path                       | Description                                                                |
| -------------------------- | -------------------------------------------------------------------------- |
| `GET /`                    | Search form, categories with course counts, courses starting soon, cities  |
| `GET /courses`             | Search & filters (query string below), 12 results per page                 |
| `GET /courses/[courseId]`  | Course details; 404 for invalid ids or courses that aren't publicly listed |
| `GET /instructors/[slug]`  | Instructor/center profile, open courses, reviews; 404 unless approved      |
| `GET /brand/logo-mark.svg` | Logo mark generated from the brand config (favicon)                        |

#### `/courses` query parameters

Invalid values are ignored (never an error), so any link renders.

| Param                  | Type                                                               | Meaning                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `q`                    | text ≤ 100                                                         | Words matched (AND) against title, summary, description, instructor, category, city, venue — Arabic-normalized (أ/إ/آ→ا, ة→ه, ى→ي, diacritics ignored) |
| `category`, `city`     | slug                                                               | Category / location slug                                                                                                                               |
| `age`                  | 0–18                                                               | Child's age within the course age range                                                                                                                |
| `minPrice`, `maxPrice` | whole ₪                                                            | Full course price range (swapped if inverted)                                                                                                          |
| `startFrom`, `startTo` | `YYYY-MM-DD`                                                       | Course start date range                                                                                                                                |
| `days`                 | 0–6, repeatable                                                    | Every weekly meeting falls on one of these days (0 = Sunday)                                                                                           |
| `minRating`            | 3, 4, 4.5                                                          | Minimum instructor rating                                                                                                                              |
| `available`            | `1`                                                                | Only courses with free seats                                                                                                                           |
| `sort`                 | `soonest` (default), `price_asc`, `price_desc`, `rating`, `newest` | Order. `soonest` lists upcoming open courses first, running and full ones last                                                                         |
| `page`                 | ≥ 1                                                                | Page number                                                                                                                                            |

### Server actions

| Action                                          | Input       | Effect                                                                                                                                      |
| ----------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `recordCourseView` (`features/courses/actions`) | course UUID | Calls `public.record_course_view()` once per page render in the browser; ignores invalid ids and non-public courses; never throws to the UI |

## Planned (documented as each stage lands)

| Stage | Surface                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3     | Auth actions: sign up (parent/instructor), sign in/out, profile update                                                                                  |
| 4     | Course actions: create/update draft, submit, publish (RPC), archive; trial/subscription actions                                                         |
| 5     | Booking actions (create via transactional RPC, confirm, cancel); `POST /api/payments/webhook/[provider]`; `POST /api/cron/*` (secured by `CRON_SECRET`) |
| 6     | Admin actions (approvals, moderation, settings, categories/locations)                                                                                   |
| 7     | Messaging, reviews and notification actions                                                                                                             |
