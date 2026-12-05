# Business rules

Values marked ⚙️ are **configurable by administrators** (database, not code).
Defaults come from `database/seeds/0001_reference_data.sql`.

## Subscription plans ⚙️

| Plan (`code`)           | Max active courses | Monthly price |
| ----------------------- | -----------------: | ------------: |
| Basic (`basic`)         |                  1 |           ₪10 |
| Standard (`standard`)   |                  5 |           ₪20 |
| Unlimited (`unlimited`) | unlimited (`NULL`) |           ₪30 |

- Stored in `subscription_plans` (`max_active_courses`, `monthly_price_agorot`).
- Only **active published** courses (`published`, `full`) count toward the limit —
  never drafts, completed, expired, suspended or archived courses
  (`PLAN_LIMIT_COUNTED_STATUSES` in `features/courses/domain/course-status.ts`).
- Enforced server-side when publishing (Stage 4), in the service and the database.

## Booking & payment add-on ⚙️

- `subscription_addons.booking_payments` = ₪20/month on top of any plan
  (Basic ₪30, Standard ₪40, Unlimited ₪50 in total).

## Commission ⚙️

- `platform_settings['billing.commission_rate_bps']` = `1000` (10%).
- Calculated **server-side** on the **full course price**, even when only a deposit
  (or nothing, for cash) is paid through the platform.
- Formula: `commission_agorot = round(price_agorot × rate_bps / 10000)` (half away from zero).
  Implemented by `applyBasisPoints` (`src/utils/money.ts`); the database CHECK uses the same formula.
- Example: price ₪500 → commission ₪50 → instructor net ₪450 (before other fees).
- Each booking stores `course_price_agorot`, `commission_rate_bps`, `commission_agorot`:
  later changes to prices or the rate never alter existing bookings.
- Commissions also apply during the free trial.

## Free trial ⚙️

- `trial.enabled` = true, `trial.duration_months` = 6, `trial.reminder_days_before_end` = [30, 7, 1].
- Start/end are calculated automatically when the instructor subscribes; one trial
  per instructor ever (unique index).
- During the trial the instructor chooses the plan for afterwards; can change or cancel.
- Automatic renewal only with **explicit consent** (`auto_renew_consented_at` required).
- No raw card data is stored — only an opaque provider reference.

## Course publication

Mandatory before a course can be `pending_approval`, `published` or `full`:
title, description, instructor, category, location, age range, **specific positive
total price**, start and end dates, number of sessions, weekly schedule (≥ 1 slot,
enforced in Stage 4), capacity and cover image. "Contact us for pricing" is impossible:
price is a positive integer column.

`courses.require_admin_approval` ⚙️ (default true): submitted courses wait in
`pending_approval` for an administrator.

## Course statuses

| Status             | Meaning                                           | Public  | Counts toward plan |
| ------------------ | ------------------------------------------------- | ------- | ------------------ |
| `draft`            | Being edited; may be incomplete                   | no      | no                 |
| `pending_approval` | Submitted, waiting for admin                      | no      | no                 |
| `published`        | Live and bookable                                 | **yes** | **yes**            |
| `full`             | Live, no seats left (`reserved_seats = capacity`) | **yes** | **yes**            |
| `completed`        | End date passed, had registrations                | no      | no                 |
| `expired`          | End date passed without registrations             | no      | no                 |
| `suspended`        | Unpublished by an administrator                   | no      | no                 |
| `archived`         | Hidden by the instructor                          | no      | no                 |

Automatic transitions (Stage 4): courses that stop meeting the publication
requirements revert to `draft`; courses past their end date leave search
immediately (queries filter on `end_date`) and are moved to `completed`/`expired`
by a scheduled job. Instructors cannot self-publish, lift a suspension, or edit
seats/ratings/view counters (database guard trigger).

## Marketplace visibility & search (Stage 2)

- A course appears publicly only if: status `published` or `full`, end date not yet
  passed (Israel date), instructor approved and account active, category and location
  active. Defined once in the `public_course_listings` view.
- Full courses stay visible (marked «اكتمل العدد») until their end date; "available
  only" hides them.
- Seats badge: "limited" when ≤ max(3, 20% of capacity) seats remain.
- Days filter: a course matches when **all** its weekly meetings fall on the selected days.
- Rating filter and rating sort use the instructor's rating (courses with no reviews
  never pass a rating filter).
- Instructor contact details are public only with the instructor's consent
  (`show_contact_info`). Booking and in-platform messaging arrive in Stages 5 and 7;
  until then course pages show only working contact links.
- Reviewer names are shortened to first name + initial of the last name.
- Demo content is badged «بيانات تجريبية» and hidden in production by default.

## Accounts (Stage 3)

- **Roles:** parent, instructor (individual or center), admin. Visitors choose
  parent or instructor at sign-up; administrator accounts are never self-service.
- **Sign-up data (minimal):** full name, e-mail, password; town (optional); phone
  (optional for parents, required for instructors so the platform can reach them
  during approval). Instructors also choose individual/center and a display name.
- **Instructor approval:** new instructor profiles start as «قيد المراجعة» (pending)
  and are invisible to parents until an administrator approves them (Stage 6).
  Instructors can edit their profile at any time; they can never change their own
  status.
- **Children:** first name + birth date only (after 2000-01-01, not in the future),
  at most 12 per parent. A child referenced by a booking can't be deleted (booking
  history must survive).
- **Passwords:** 8–72 characters with letters and digits. Changing it requires the
  current password; a reset link is valid for 1 hour, works once, and the
  "new password" form is available for 30 minutes after opening it.
- **E-mail:** the login e-mail is the account's contact e-mail and isn't editable
  from the profile (a provider-verified change flow can be added later).
- **Suspended accounts** can't sign in and are treated as signed out everywhere.
- **Rate limits** (per fixed window):

  | Action           | Limit                                   |
  | ---------------- | --------------------------------------- |
  | Sign-in          | 30 / 10 min per IP, 10 / 10 min per e-mail |
  | Sign-up          | 10 / hour per IP                        |
  | Password reset   | 10 / hour per IP, 3 / hour per e-mail   |
  | Password change  | 5 / 15 min per user                     |

## Bookings

- Booking status (`pending → confirmed / rejected / canceled → completed`) is separate from
  payment status (`unpaid, pending, deposit_paid, paid, partially_refunded, refunded`).
- Payment options: `full_online`, `deposit_online` (rest paid to the instructor), `cash`.
- One active booking per child per course (unique index); seats can never exceed
  capacity (CHECK on `reserved_seats`), even under concurrency.
- Cancellation, refund and settlement **policies are not hardcoded**; they will be
  configured once decided.

## Messaging

- `messaging.contact_restrictions_enabled` ⚙️ (default false): when on, messages with
  external phone numbers/links are flagged for moderation (booking-enabled instructors).
- `messaging.response_reminder_hours` ⚙️ (default 24).

## Changing a configurable value

Use the admin dashboard (Stage 6). Until then, update the database row (e.g.
`update platform_settings set value = '1200' where key = 'billing.commission_rate_bps'`),
which only administrators may do under RLS. Every change is recorded in `audit_logs`
once the admin dashboard is implemented.
