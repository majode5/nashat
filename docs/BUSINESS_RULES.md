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
- Enforced in the database when a course is submitted (`assert_course_quota`,
  which locks the subscription row so two parallel submissions cannot both pass).
  Courses already listed stay listed; a further submission is refused with
  «وصلت إلى الحد الأقصى لخطتك».
- Moving to a smaller plan is refused while more courses are listed than the
  new plan allows (`plan_below_usage`) — unpublish some first.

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
- Only an **approved** instructor can start the trial (dashboard → «الاشتراك»).
  They choose a plan and, optionally, the booking add-on; both can be changed
  during the trial (`change_subscription_plan`, `set_booking_addon`).
- During the trial the instructor chooses the plan for afterwards; can change or cancel.
  Cancelling sets `cancel_at_period_end`; it can be undone until the end date.
- **Listing requires a running trial or active subscription.** Without one, new
  submissions are refused (`subscription_required`) and the instructor's
  courses disappear from the marketplace (the public view checks it) — they are
  not deleted and come back when the subscription runs again.
- When the trial ends, the maintenance job sets the subscription to `past_due`
  (or `canceled` if the instructor cancelled). Paid renewal arrives with the
  payment provider (Stages 5–6). The dashboard warns 14 days before the end, and
  the instructor gets an in-app notification at each `trial.reminder_days_before_end` ⚙️
  threshold (default 30, 7, 1 days). E-mail/SMS delivery is not connected yet.
- Automatic renewal only with **explicit consent** (`auto_renew_consented_at` required).
- No raw card data is stored — only an opaque provider reference.

## Course publication

Mandatory before a course can be `pending_approval`, `published` or `full`:
title, description, instructor, category, location, age range, **specific positive
total price**, start and end dates, number of sessions, weekly schedule (≥ 1 slot,
enforced in Stage 4), capacity and cover image. "Contact us for pricing" is impossible:
price is a positive integer column.

`courses.require_admin_approval` ⚙️ (default true): submitted courses wait in
`pending_approval` for an administrator; when false they are published at once.

Submitting (`submit_course()`, Stage 4) also requires: the instructor profile is
**approved**, a running trial/subscription, and room in the plan. The editor
shows a live checklist of what is missing; drafts can be saved incomplete, but
every value entered must be valid (price ₪0.01–₪100,000 with up to two
decimals, ages 0–18, capacity 1–500, end date ≥ start date, up to 14 weekly
slots without duplicates).

- The number of sessions is suggested from the schedule and dates; the
  instructor may override it.
- Edits to a published course go live immediately (no re-approval — open
  decision). If an edit removes a mandatory field, the course goes back to
  `draft` in the same save and leaves the marketplace.
- A course cannot lose its last weekly slot while submitted/listed (database
  check at commit: the course reverts to `draft`).
- Cover image: JPEG, PNG or WebP (checked by content, not file name), up to
  5 MB, at least 200 × 200 px. The server re-encodes it to WebP (max 1600 px),
  which also strips camera metadata such as GPS location.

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

Automatic transitions (Stage 4):

- `published` ↔ `full` follows the seats (`reserved_seats = capacity`).
- Courses that stop meeting the publication requirements revert to `draft`
  (`status_reason = requirements_missing`).
- Courses past their end date leave search immediately (queries filter on
  `end_date`); the daily maintenance job (`run_maintenance()`) then moves them
  to `completed` (had confirmed/completed registrations) or `expired`
  (`status_reason = ended`).

Instructor actions:

| From                                 | Allowed actions                               |
| ------------------------------------ | --------------------------------------------- |
| `draft`                              | edit, submit, archive, delete, duplicate      |
| `pending_approval`, `published`, `full` | edit, unpublish (→ draft), duplicate       |
| `expired`                            | edit (new dates), resubmit, archive, duplicate |
| `completed`                          | archive, duplicate (final — run it again as a copy) |
| `suspended`                          | duplicate only (an administrator lifts it)    |
| `archived`                           | duplicate only (final)                        |

Instructors cannot self-publish, lift a suspension, reopen archived/completed
courses, or edit seats/ratings/view counters/submission dates (database guard
trigger). Duplicating copies content and schedule but not dates or the cover.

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
- A course is bookable when it is listed (published), the instructor has the **booking add-on**,
  booking is enabled on the course, and seats are left. Otherwise parents only see contact options.
- Payment options (chosen per course by the instructor):
  - `full_online` — full price through the platform (card or Bit); **confirms immediately** on payment.
  - `deposit_online` — only when the course has a deposit (must be below the price); the deposit is
    paid online and confirms the booking; the rest is paid to the instructor, who records it.
  - `cash` — only when the instructor allows it; the booking waits for the **instructor's confirmation**.
- Only parents book, only for their own children. A phone number is required (asked once in the form).
  Child data shared with the instructor: first name and age only (consent checkbox).
- **Age rule:** the child's age at the course start (or today, if it already started) must be within
  the course's age range.
- One active booking per child per course; seats can never exceed capacity, even under concurrency
  (row lock + CHECK). A double submit with the same form returns the same booking.
- **Seat hold ⚙️:** an unpaid online booking holds its seat for `bookings.payment_hold_minutes` (30).
  After that it is canceled (`payment_expired`) and the seat freed. A payment that arrives later is
  refunded automatically.
- Payment outcomes are trusted only from the provider's signed notification, never from the browser.
- Booking rate limit: 10 attempts / 10 min per parent.

### Cancellations and refunds

- A parent may cancel a booking only while it is pending and unpaid. Confirmed bookings are canceled
  by the instructor (the parent sees "contact the instructor").
- The instructor may reject a pending, unpaid booking, or cancel a confirmed one. When canceling they
  choose the refund (default: everything paid through the platform; 0 is allowed; never more than was
  paid). The refund goes back through the payment provider; if it fails, the admin follows up (Stage 6).
- Money paid in cash is settled between parent and instructor (outside the platform).
- These are interim rules; the formal cancellation/refund policy is still an open decision.

### Commission timing

- The commission (10% of the full price ⚙️, snapshot on the booking) is **earned when the booking is
  confirmed** (by payment or by the instructor) — also for cash bookings.
- Rejecting or canceling reverses a pending commission; an already earned one is reversed when
  `billing.reverse_commission_on_cancel` ⚙️ is true (default).

### Instructor balance

- `/dashboard/finance` shows the ledger: online payments − commissions − refunds − payouts = amount
  the platform owes the instructor (negative = the instructor owes commission, e.g. from cash bookings).
- The administration records payouts and payments received from instructors (see Administration).

### Course end

- Daily maintenance marks confirmed bookings of ended courses `completed` and cancels bookings that
  were never confirmed (`course_ended`).

## Messaging (Stage 7)

- Only a **parent** starts a conversation ("اسأل المدرّب"), with an approved, publicly listed
  instructor — about one of the instructor's listed courses, a course the parent booked, or in
  general. One conversation per parent + instructor + course; asking again continues it.
- Both sides reply; a message is 1–2000 characters. Limits: 30 messages per 10 minutes and 10 new
  conversations per day per user.
- The other side's phone number is never shown in messages; parents see the instructor's public
  contact links only if the instructor chose to publish them.
- **Contact restriction** `messaging.contact_restrictions_enabled` ⚙️ (default **off**): when on,
  messages in conversations with instructors who have the booking add-on are checked for phone
  numbers, e-mail addresses, links and messaging-app names (Arabic-Indic digits and separators
  included). Such a message is **held**: only its sender (with a notice) and administrators see
  it, until an administrator approves it (delivered as is) or hides it. Rationale: the add-on is
  paid through platform bookings, so moving the deal off the platform is discouraged there.
- Administrators can lock a conversation (reason required); nobody can then write in it.
- **Reply reminder** `messaging.response_reminder_hours` ⚙️ (default 24): if a parent's last
  message has had no answer for that long (and is under 14 days old), the instructor gets one
  reminder notification.

## Notifications (Stage 7)

- In-app only for now (header bell + `/notifications`); e-mail/SMS will follow once a provider is
  chosen. Opening a notification marks it read and follows its link (only in-app links).
- Sent automatically for: booking requests, confirmations, payments, rejections and
  cancellations (to the other side), refunds, course completion (review invitation), instructor
  and course moderation decisions, new messages (once per conversation while unread), reply
  reminders, new reviews and replies, and trial-ending reminders.
- Read notifications are deleted after 180 days; unread ones are kept.

## Reviews (Stage 7)

- A parent may review a course once their booking is **confirmed and the course has started**, or
  completed: 1–5 stars and an optional comment (≤ 2000 characters). One review per parent and
  course; it can be edited later (unless hidden). Verified reviews only — every review comes
  from a platform booking.
- The reviewer is shown as first name + initial of the last name.
- The course's instructor may reply publicly (edit or remove the reply) and may **report** a review
  with a reason. A reported review **stays published** until an administrator decides: hide it
  (reason, shown to the parent), or dismiss the report. Hidden reviews can be published again.
- Course and instructor ratings are recalculated automatically from published reviews.

## Administration (Stage 6)

### Instructors

- pending → approved or rejected; rejected → approved; approved → suspended; suspended → approved.
- Rejecting and suspending require a reason, shown to the instructor in their account.
- Only approved instructors are listed; suspending hides the profile and every course at once.

### Courses

- Approving a pending course publishes it only if the data is complete, the instructor is approved
  and the plan allows another listed course (the same checks as publishing directly).
- "Return to the instructor" (reject) moves the course back to **draft** with a reason, so the
  instructor can fix and resubmit it.
- Suspending (pending, published or full) requires a reason; the instructor can't edit a suspended
  course, existing bookings stay. Reinstating publishes it again with the approval checks.

### Accounts

- Suspending an account (reason required) blocks sign-in; for an instructor it also suspends an
  approved profile. Reactivating the account does **not** reactivate the profile — that is a
  separate decision in the instructors section.
- An administrator can't change their own account's status.

### Bookings

- Administrators can cancel any pending or confirmed booking, choosing the refund (default: all paid
  online). Commission follows the same rules as an instructor cancellation.

### Finance

- **Payout schedule (decided after Stage 6):** payouts to instructors are made **manually, once a
  month** — the administrator transfers each positive balance and records it here.
- **Payout**: records a bank transfer already made to the instructor for their whole positive
  balance (bank reference required). The settlement keeps the breakdown since the previous payout
  (gross, commission, refunds, adjustments) and a ledger entry brings the balance to zero.
- **Payment from an instructor**: when the balance is negative (commission owed, e.g. cash
  bookings) the administrator records what was received (up to the debt, reference required).
- **Failed refunds**: retry with the provider, or — after refunding outside the platform — mark as
  refunded manually with a reference.

### Catalog, pricing and settings

- Categories, regions and cities have an Arabic name (required) and optional Hebrew/English names,
  a unique URL slug, a sort order and an active flag. Nothing is deleted: deactivating a category
  or city used by listed/pending courses, or a region with active cities, is refused.
- A new active city appears immediately in instructor forms and search filters — no code change.
- Plan and add-on changes (price, limit, availability) apply to future decisions: courses already
  listed above a lowered limit stay listed, but no more can be published. At least one plan must
  stay available. Commission changes apply to new bookings only (snapshots).

## Changing a configurable value

Use `/admin/settings` (rules) or `/admin/pricing` (plans, add-on). Values are validated, and every
change is recorded in the audit log (`/admin/audit`) with the old and new value.
