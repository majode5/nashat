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

## Current surface (Stages 2–4)

### Pages (Server Components, read-only, visitor scope `anon`)

| Path                       | Description                                                                |
| -------------------------- | -------------------------------------------------------------------------- |
| `GET /`                    | Search form, categories with course counts, courses starting soon, cities  |
| `GET /courses`             | Search & filters (query string below), 12 results per page                 |
| `GET /courses/[courseId]`  | Course details; 404 for invalid ids or courses that aren't publicly listed |
| `GET /instructors/[slug]`  | Instructor/center profile, open courses, reviews; 404 unless approved      |
| `GET /brand/logo-mark.svg` | Logo mark generated from the brand config (favicon)                        |

### Account pages (Stage 3)

Pages marked 🔒 call `requireUser()` themselves; visitors are redirected to
`/login?next=<path>`, other roles to `/account`. All are `noindex`.

| Path                         | Access                  | Description                                                                 |
| ---------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| `GET /login`                 | visitors                | Sign-in (`?next=` same-site path, `?signedOut=1`, `?error=link`); demo logins listed in development |
| `GET /register`              | visitors                | Sign-up as parent or instructor/center (`?role=instructor` preselects)      |
| `GET /register/check-email`  | anyone                  | Shown when the provider requires e-mail confirmation (Supabase)             |
| `GET /forgot-password`       | anyone                  | Request a reset link                                                        |
| `GET /reset-password`        | recovery session        | New password; only within 30 min of opening a reset link                    |
| `GET /account`               | 🔒 any role              | Profile (name, phone), parent's town, instructor approval status            |
| `GET /account/children`      | 🔒 parent                | List/add/edit/delete children                                               |
| `GET /account/instructor`    | 🔒 instructor            | Public profile editor (name, kind, slug, bio, city, contact, consent)       |
| `GET /account/security`      | 🔒 any role              | Change password (current password required)                                 |

### Instructor dashboard (Stage 4)

All pages are 🔒 instructor-only (`requireUser({ roles: ["instructor"] })`) and `noindex`.

| Path                             | Description                                                                                                    |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `GET /dashboard`                 | Overview: approval status, subscription/trial (days left, plan usage), course and view statistics, recent courses (`?done=` confirmation) |
| `GET /dashboard/courses`         | All own courses with status, missing requirements and actions. `?tab=all\|active\|pending\|drafts\|ended\|archived`, `?done=unpublish\|archive\|delete` |
| `GET /dashboard/courses/new`     | Course editor (new draft)                                                                                      |
| `GET /dashboard/courses/[id]`    | Course editor; 404 unless the course is the caller's. `?saved=created\|duplicated\|submitted\|published`      |
| `GET /dashboard/subscription`    | Start the free trial, current plan, change plan, booking add-on, cancel/resume                                 |

### Route handlers

| Route                | Description                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET\|POST /api/cron/maintenance` | Scheduled job (daily). `Authorization: Bearer <CRON_SECRET>` (constant-time compare) → 401 otherwise, 503 if `CRON_SECRET` is unset. Runs `public.run_maintenance()` and returns its counts as JSON (`courses_completed`, `courses_expired`, `courses_reverted_to_draft`, `trials_ended`, `subscriptions_canceled`). |
| `GET /media/[...path]` | Serves images uploaded to the **local** development storage (`.data/uploads`). Only app-generated paths (`<bucket>/<uuid>/<uuid>.webp`) are accepted; anything else is 404. `Content-Type: image/webp`, immutable cache. |
| `GET /auth/callback` | Landing URL of e-mail links. `?code=` (Supabase PKCE) or `?token_hash=&type=` (Supabase OTP / local recovery), then redirect to `next` (same-site only). Invalid link → `/login?error=link` or `/forgot-password?error=link`. `Cache-Control: no-store`. |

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

Form actions (Stage 3) have the `useActionState` signature
`(previousState: FormState, formData: FormData) => Promise<FormState>` (`src/lib/forms`).
`FormState` carries a user-facing Arabic `message`, per-field `fieldErrors` and the
submitted non-secret `values`; passwords are never echoed. Unexpected errors are
logged on the server and shown as a generic message.

| Action (feature)                                       | Fields                                                                                        | Rules / effect                                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `signUpAction` (authentication)                        | `role` parent\|instructor, `fullName`, `email`, `phone` (required for instructors), `city`, `instructorKind`, `displayName`, `password`, `passwordConfirm` | Rate limited per IP; duplicate e-mail → field error; signed in → `/account?welcome=1`, else `/register/check-email` |
| `signInAction`                                         | `email`, `password`, `next`                                                                   | Rate limited per IP + e-mail; suspended accounts refused; redirect to safe `next` (default `/account`)          |
| `signOutAction`                                        | —                                                                                             | Ends the session → `/login?signedOut=1`                                                                         |
| `requestPasswordResetAction`                           | `email`                                                                                       | Rate limited; same answer whether or not the e-mail exists                                                     |
| `resetPasswordAction`                                  | `password`, `passwordConfirm`                                                                 | Requires a recovery session (≤ 30 min) → `/account?passwordReset=1`                                             |
| `changePasswordAction`                                 | `currentPassword`, `password`, `passwordConfirm`                                              | Signed in; current password re-checked; rate limited per user                                                  |
| `updateProfileAction`                                  | `fullName`, `phone`                                                                           | Own row only (RLS); e-mail is not editable                                                                     |
| `addChildAction`, `updateChildAction`, `deleteChildAction` (parents) | `firstName`, `birthDate`, `childId`                                              | Parent only; max 12 children; children with bookings can't be deleted                                          |
| `updateParentCityAction` (parents)                     | `city`                                                                                        | Parent only; unknown/inactive city clears it                                                                    |
| `updateInstructorProfileAction` (instructors)          | `kind`, `displayName`, `slug`, `headline`, `bio`, `yearsExperience`, `city`, `publicPhone`, `publicWhatsapp`, `publicEmail`, `websiteUrl` (https), `showContactInfo` | Instructor only; slug unique; status/approval untouched (guard trigger)                                         |

#### Instructor actions (Stage 4)

| Action (feature)                       | Fields                                                                                                                                                         | Rules / effect                                                                                                                                                                                                                                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saveCourseAction` (courses)           | `courseId` (empty = new), `intent` save\|submit, `title`, `summary`, `description`, `category`, `city`, `venueName`, `venueAddress`, `minAge`, `maxAge`, `price` (₪), `capacity`, `startDate`, `endDate`, `sessionsCount`, `schedule` (JSON `[{day,start,end}]`), `cover` (image file) | One transaction: content + weekly schedule (+ submission). Drafts may be incomplete; `submit` requires every publication requirement (field errors otherwise), an approved profile, a running trial/subscription and a free plan slot. A listed course that becomes incomplete returns to draft. Cover: JPG/PNG/WebP ≤ 5 MB, re-encoded to WebP. New course → redirect to its editor. |
| `courseCommandAction` (courses)        | `courseId`, `command` duplicate\|unpublish\|archive\|delete, `returnTo`                                                                                        | Duplicate → new draft (redirect to its editor). Unpublish: pending/published/full → draft. Archive: draft/completed/expired (final). Delete: drafts without bookings. Redirects to `returnTo?done=<command>` (dashboard paths only).                                                                              |
| `startTrialAction` (subscriptions)     | `plan`, `bookingAddon`                                                                                                                                         | Approved instructors, once ever, while `trial.enabled`; length `trial.duration_months`                                                                                                                                                                                                                          |
| `changePlanAction`                     | `plan`                                                                                                                                                         | Refused if the plan allows fewer courses than are currently listed                                                                                                                                                                                                                                              |
| `bookingAddonAction`                   | `enabled` on\|off                                                                                                                                              | Toggles the booking & payments add-on                                                                                                                                                                                                                                                                           |
| `cancellationAction`                   | `cancel` on\|off                                                                                                                                               | Cancel at the end of the trial/period, or resume                                                                                                                                                                                                                                                                |

Server Actions accept bodies up to 6 MB (`experimental.serverActions.bodySizeLimit`)
for image uploads; images are validated again on the server.

## Planned (documented as each stage lands)

| Stage | Surface                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5     | Booking actions (create via transactional RPC, confirm, cancel); `POST /api/payments/webhook/[provider]`; more `/api/cron/*` jobs (trial reminders) |
| 6     | Admin actions (approvals, moderation, settings, categories/locations)                                                                                   |
| 7     | Messaging, reviews and notification actions                                                                                                             |
