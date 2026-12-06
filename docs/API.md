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

## Current surface (Stages 2–8)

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

### Bookings & payments (Stage 5)

| Path                                   | Who          | Description |
| -------------------------------------- | ------------ | ----------- |
| `GET /courses/[id]` (booking box)      | everyone     | Shows price, seats left and payment options when the course is bookable (`course_booking_options()`); "full" when no seats; non-parents see a "parents only" note. Hidden when the instructor has no booking add-on or booking is off. |
| `GET /courses/[id]/book`               | 🔒 parent    | Booking form: child (eligibility by age at course start), payment option, card/Bit, phone (only if the account has none), notes, consent. |
| `GET /checkout/simulated/[paymentId]`  | 🔒 parent (owner) | The simulated provider's "hosted page": amount, course, child; buttons *complete* / *simulate decline*. Takes no card data. |
| `GET /account/bookings`                | 🔒 parent    | Own bookings with status, payment, amounts and actions (pay again while the hold lasts, cancel while pending). |
| `GET /account/bookings/[id]`           | 🔒 parent    | One booking. `?done=booked\|canceled`, `?payment=success\|failed\|late\|error` (hints only — the page always shows the recorded state). |
| `GET /dashboard`                       | 🔒 instructor | Now also: confirmed-bookings count and an alert when cash bookings await a decision. |
| `GET /dashboard/bookings`              | 🔒 instructor | Bookings of own courses. `?tab=pending\|confirmed\|completed\|closed`, `?course=<id>`, `?done=confirmed\|rejected\|canceled\|refunded\|refund_failed\|paid`. Parent name and phone are shown only here (needed to run the course). |
| `GET /dashboard/finance`               | 🔒 instructor | Ledger totals (online payments, commission, refunds, payouts, balance owed), cash received directly, latest entries. |

### Administration (Stage 6)

Every page requires the `admin` role (others are redirected; visitors go to sign-in).
Lists are paginated (25, `?page=`), searchable (`?q=`) and link-based (work without JavaScript).

| Path | Description |
| ---- | ----------- |
| `GET /admin` | Queues (pending instructors, pending courses, refunds needing attention) and statistics: people, money (online payments, net commission, owed to / by instructors), subscriptions |
| `GET /admin/instructors` | `?tab=pending\|approved\|rejected\|suspended\|all` (default pending) |
| `GET /admin/instructors/[id]` | Profile, contact, plan, balance, courses, history; actions by status. `?done=approved\|rejected\|suspended` |
| `GET /admin/courses` | `?tab=pending\|listed\|suspended\|drafts\|ended\|all` |
| `GET /admin/courses/[id]` | Details, missing data, instructor status, schedule, history; moderation. `?done=approved\|rejected\|suspended\|reinstated` |
| `GET /admin/users` | `?role=parent\|instructor\|admin`; suspend / reactivate. `?done=suspended\|reactivated` |
| `GET /admin/bookings` | `?tab=active\|completed\|closed\|all`, search by course, child or parent; cancel with refund. `?done=canceled\|refunded\|refund_failed` |
| `GET /admin/finance` | Ledger totals, refunds needing attention, instructor balances (payout / payment received), recent settlements. `?done=payout\|received\|retried\|retry_failed\|manual` |
| `GET /admin/categories`, `/new`, `/[id]` | Categories with usage; create / edit (names ar/he/en, slug, icon, order, active) |
| `GET /admin/geography`, `/regions/new`, `/regions/[id]`, `/cities/new`, `/cities/[id]` | Regions and their cities; create / edit |
| `GET /admin/pricing` | Plans and the booking add-on (one form each) |
| `GET /admin/settings` | All configurable rules, grouped, saved together |
| `GET /admin/audit` | Audit log, newest first. `?type=<entity_type>`, `?entity=<id>` |
| `GET /admin/reviews` | `?tab=reported\|hidden\|all` (default reported); hide (reason) / publish / dismiss report. `?done=hidden\|published\|dismissed` |
| `GET /admin/messages` | Messages held for moderation (contact details detected); approve / hide. `?done=approved\|hidden` |
| `GET /admin/messages/[id]` | Whole conversation for moderation (held and hidden messages included); lock (reason) / unlock. `?done=locked\|unlocked\|approved\|hidden` |

### Communication & reviews (Stage 7)

| Path | Who | Description |
| ---- | --- | ----------- |
| `GET /account/messages` | parent | Conversations, newest first, unread highlighted; refreshes every 30 s |
| `GET /account/messages/[id]` | parent | One conversation (opening it marks it read); reply box; held/hidden notices on own messages; refreshes every 15 s |
| `GET /dashboard/messages`, `/dashboard/messages/[id]` | instructor | The same for instructors (each role is redirected to its own area) |
| `GET /dashboard/reviews` | instructor | Reviews of the instructor's courses (hidden ones marked); reply, report. `?done=replySaved\|reported` |
| `GET /notifications` | signed in | Notifications, newest first; opening one marks it read and follows its in-app link; "mark all read". `?done=read` |
| `/courses/[id]`, `/instructors/[slug]` | — | "اسأل المدرّب": visitors → sign-in link that returns to the page; parents → question form; other roles → nothing |
| `/account/bookings/[id]` | parent | Review form once the course has started (or ended); edit while not hidden; "اسأل المدرّب" about the course. `?done=reviewed` |

The header shows, for parents and instructors, a messages icon (unread conversations) and a bell
(unread notifications).

### Route handlers

| Route                | Description                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/health` | Health check for uptime monitors and the E2E server (Stage 8). Runs `select 1` on the database: 200 `{"status":"ok"}` or 503 `{"status":"unavailable"}` (the error is logged, never returned). `Cache-Control: no-store`. No authentication; reveals nothing else. |
| `GET\|POST /api/cron/maintenance` | Scheduled job (daily). `Authorization: Bearer <CRON_SECRET>` (constant-time compare) → 401 otherwise, 503 if `CRON_SECRET` is unset. Runs `public.run_maintenance()` and returns its counts as JSON (`courses_completed`, `courses_expired`, `courses_reverted_to_draft`, `trials_ended`, `subscriptions_canceled`, and since Stage 5 `booking_holds_released`, `bookings_completed`, `bookings_canceled_unconfirmed`, and since Stage 7 `trial_reminders`, `reply_reminders`, `notifications_removed` from `run_notification_jobs()`). |
| `POST /api/payments/webhooks/[provider]` | Payment provider notifications. Body ≤ 64 KB (413). Verified by the provider adapter (simulated: hex HMAC-SHA256 of the raw body in `x-nashat-signature`) → 403 on a bad signature, 404 for an unknown provider or payment reference. Applied in the system scope; idempotent. Response: `{received: true, outcome: confirmed\|failed\|refund_required\|already_processed}`. A payment for a booking whose hold expired is refunded automatically. |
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

#### Booking & payment actions (Stage 5)

| Action (feature)                       | Fields | Rules / effect |
| -------------------------------------- | ------ | -------------- |
| `createBookingAction` (bookings)       | `childId`, `option` full_online\|deposit_online\|cash, `method` card\|bit, `notes` ≤ 1000, `phone` (if missing), `consent`, `idempotencyKey` (UUID rendered with the form) | Parent only; rate limited 10 / 10 min per user. `create_booking()` re-checks everything under a course row lock. Online → redirect to the provider checkout; cash → `/account/bookings/<id>?done=booked`. A repeated submit with the same key returns the same booking. |
| `payBookingAction`                     | `bookingId`, `method` | Parent's own pending online booking while its hold lasts → new checkout (earlier attempts canceled) |
| `cancelMyBookingAction`                | `bookingId` | Parent; only while pending and unpaid → `?done=canceled` |
| `simulatedCheckoutAction` (payments)   | `outcome` success\|failure | Simulated page only: builds a **signed** notification and processes it exactly like the webhook → `/account/bookings/<id>?payment=success\|failed\|late` |
| `instructorBookingAction` (bookings)   | `bookingId`, `command` confirm\|reject\|cancel\|record_payment, `reason`, `refund` (₪; blank = everything paid online), `returnTo` | Course owner (or admin). Confirm: pending cash bookings. Reject: pending, not yet paid. Cancel: confirmed (or pending cash) — opens a refund ≤ the refundable amount (field error otherwise) and executes it with the provider. Record payment: cash price or the balance after a deposit. Redirects to `returnTo?done=<outcome>` (only under `/dashboard/bookings`). |

#### Administration actions (Stage 6, `administration` feature)

All require the `admin` role (service) and run audited `admin_*` database functions. Command
actions redirect to `returnTo` (only paths under `/admin`) with `?done=<outcome>`; form errors are
returned in place.

| Action | Fields | Effect |
| ------ | ------ | ------ |
| `instructorCommandAction` | `instructorId`, `action` approve\|reject\|suspend\|reinstate, `reason` (required to reject/suspend) | `admin_set_instructor_status` |
| `courseCommandAction` | `courseId`, `action` approve\|reject\|suspend\|reinstate, `reason` (required to reject/suspend) | `admin_moderate_course` (approve/reinstate re-check completeness, instructor approval, plan quota) |
| `accountCommandAction` | `userId`, `action` suspend\|reactivate, `reason` | `admin_set_account_status` (never one's own) |
| `adminCancelBookingAction` | `bookingId`, `reason`, `refund` (₪, blank = everything paid online) | `cancel_booking` as admin, then the refund is executed with the provider |
| `payoutAction` | `instructorId`, `reference` (required), `notes` | `admin_record_payout` (whole positive balance) |
| `instructorPaymentAction` | `instructorId`, `amount` (₪, ≤ debt), `reference` | `admin_record_instructor_payment` |
| `refundCommandAction` | `refundId`, `action` retry\|manual, `reference` (manual) | `admin_retry_refund` + provider, or `admin_complete_refund_manually` |
| `saveCategoryAction`, `saveRegionAction`, `saveLocationAction` | `id` (blank = new), `nameAr`/`nameHe`/`nameEn`, `slug`, `sortOrder`, `isActive`; category: `description`, `icon`; city: `regionId`, `latitude`, `longitude` | `admin_save_*`; `slug_taken`, `in_use:n`, `region_inactive` → field errors |
| `savePlanAction`, `saveAddonAction` | `id`, names, `description`, `price` (₪); plan: `maxCourses` (blank = unlimited), `sortOrder`, `isActive` | `admin_update_plan` / `admin_update_addon`; returns a success message |
| `saveSettingsAction` | one field per setting key | Validated with the settings schema; only changed keys saved (`admin_update_setting`), in one transaction |

#### Communication & review actions (Stage 7)

| Action | Who | Fields | Effect |
| ------ | --- | ------ | ------ |
| `startConversationAction` (`messaging`) | parent | `instructorId`, `courseId` (optional), `body` | `start_conversation` (reuses the thread for the same instructor + course); redirects to the conversation. Rate limit: 10 new conversations / day |
| `sendMessageAction` | participant | `conversationId`, `body` (1–2000) | `send_message`; returns "sent" or "held for review". Rate limit: 30 messages / 10 min |
| `moderateMessageAction` | admin | `messageId`, `action` approve\|hide, `reason` | `admin_moderate_message` (audited) |
| `conversationLockAction` | admin | `conversationId`, `action` lock\|unlock, `reason` (required to lock) | `admin_set_conversation_lock` (audited) |
| `openNotificationAction` (`notifications`) | signed in | `notificationId` | Marks it read, redirects to its link (in-app paths only) |
| `markAllNotificationsReadAction` | signed in | — | `mark_notifications_read(null)` |
| `submitReviewAction` (`reviews`) | parent | `bookingId`, `rating` 1–5, `comment` (≤ 2000) | `submit_review` (create or edit). Rate limit: 20 / hour |
| `replyReviewAction` | instructor | `reviewId`, `reply` (empty removes it) | `reply_to_review` |
| `reportReviewAction` | instructor | `reviewId`, `reason` | `report_review` (stays published until an administrator decides) |
| `moderateReviewAction` | admin | `reviewId`, `action` hide\|publish\|dismiss, `reason` (required to hide) | `admin_moderate_review` (audited) |

The course editor (`saveCourseAction`) gained `bookingEnabled`, `allowCash` and `deposit` (₪, must be below the price); enabling booking requires the booking add-on.

Server Actions accept bodies up to 6 MB (`experimental.serverActions.bodySizeLimit`)
for image uploads; images are validated again on the server.
