# Database

PostgreSQL (Supabase). Schema is defined only by the ordered SQL files in
`database/migrations/` — never change a deployed database by hand.

## Conventions

- `uuid` primary keys (`gen_random_uuid()`), `bigint identity` for append-only logs.
- `created_at` / `updated_at` (`timestamptz`) with the `set_updated_at` trigger.
- Money: `integer` **agorot** (`*_agorot`, 1 ₪ = 100). Rates: `integer` **basis points** (`*_bps`, 1000 = 10%).
- Localized reference text: `jsonb` validated by `is_localized_text()` — `{"ar": "…"}` required, `he`/`en` optional.
- Enums for closed state sets; text keys for open sets (notification types, icon keys).
- Every table has RLS enabled (checked by an integration test).

## Entity overview

```
auth.users 1─1 users ─┬─1 parent_profiles 1─* children
                      └─1 instructor_profiles ─┬─* courses ─┬─* course_schedules
                                               │            ├─* course_images
                                               │            └─* course_daily_stats
                                               ├─* instructor_subscriptions ─┬─* instructor_subscription_addons ─* subscription_addons
                                               │        └─ plan → subscription_plans
                                               │        └─* subscription_invoices
                                               └─* financial_ledger_entries
regions 1─* locations ←─ courses, parent_profiles, instructor_profiles
categories ←─ courses

bookings (course, parent, child, instructor) ─1 commissions
         └─* payments ─* refunds
instructor_settlements ←─ financial_ledger_entries (also → booking/payment/refund/commission)
conversations (parent, instructor, course?) ─* messages
reviews (course, instructor, parent, booking?)
notifications (user) · audit_logs · platform_settings
```

## Tables

| Table                                       | Purpose                                          | Key constraints                                                                                                                                                              |
| ------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                                     | App account per auth user: role, status, contact | role/status/is_demo/email changeable only by admins or the system (trigger); created by `handle_new_auth_user`                                                                |
| `parent_profiles`                           | Parent data                                      | 1:1 with users                                                                                                                                                               |
| `children`                                  | First name + birth date only                     | owned by parent                                                                                                                                                              |
| `instructor_profiles`                       | Public instructor/center profile                 | starts `pending`; approval & rating columns admin/system only                                                                                                                |
| `regions`, `locations`                      | Geography                                        | slug unique; deactivate instead of delete                                                                                                                                    |
| `categories`                                | Activity categories                              | icon key from allow-list                                                                                                                                                     |
| `courses`                                   | Course listing                                   | `courses_publication_requirements` (complete data for pending/published/full); price > 0; date & age ranges; `reserved_seats <= capacity`; deposit < price                   |
| `course_schedules`                          | Weekly slots (0 = Sunday)                        | end > start; unique slot                                                                                                                                                     |
| `course_images`, `course_daily_stats`       | Gallery; daily views/inquiries                   |                                                                                                                                                                              |
| `subscription_plans`, `subscription_addons` | Prices & limits (admin-editable)                 | `max_active_courses NULL` = unlimited                                                                                                                                        |
| `platform_settings`                         | Key/value business settings                      | values validated in `src/config/platform-settings.ts`                                                                                                                        |
| `instructor_subscriptions`                  | Trial & subscription lifecycle                   | one open per instructor; one trial ever; auto-renew needs consent timestamp                                                                                                  |
| `instructor_subscription_addons`            | Active add-ons                                   | one active per add-on                                                                                                                                                        |
| `subscription_invoices`                     | Billing with **price snapshot**                  | total = plan + add-ons − discount                                                                                                                                            |
| `bookings`                                  | Registrations                                    | separate `status` / `payment_status`; price/rate/commission snapshot; commission = round(price × bps / 10000); amounts sum to price; one active booking per child per course |
| `payments`                                  | Transactions (any provider incl. cash)           | unique (provider, reference); no card data                                                                                                                                   |
| `commissions`                               | One per booking                                  | amount matches rate                                                                                                                                                          |
| `refunds`                                   | Refund requests/processing                       | policy not hardcoded                                                                                                                                                         |
| `instructor_settlements`                    | Payouts                                          | net = gross − commission − refunds                                                                                                                                           |
| `financial_ledger_entries`                  | **Append-only** money trail; balance = SUM       | UPDATE/DELETE blocked                                                                                                                                                        |
| `conversations`, `messages`                 | Messaging with moderation flags                  | one thread per (parent, instructor, course)                                                                                                                                  |
| `reviews`                                   | 1 per parent per course                          | rating 1–5                                                                                                                                                                   |
| `notifications`                             | In-app notifications                             | link must be an in-app path                                                                                                                                                  |
| `audit_logs`                                | **Append-only** admin/financial actions          | no FK on actor (outlives accounts)                                                                                                                                           |
| `rate_limit_hits`                           | Fixed-window abuse counters (server-only)        | hashed bucket keys; no access for API roles; old windows pruned opportunistically                                                                                           |

## Row-level security summary

| Data                                                                                       | anon | parent             | instructor                       | admin |
| ------------------------------------------------------------------------------------------ | ---- | ------------------ | -------------------------------- | ----- |
| Active categories/locations/plans, public settings                                         | read | read               | read                             | full  |
| Approved instructor profiles, published/full courses + schedules/images, published reviews | read | read               | read (+ own)                     | full  |
| Own account / profile                                                                      | —    | read/update        | read/update                      | full  |
| Children                                                                                   | —    | own (full)         | read if booked with them         | read  |
| Course drafts                                                                              | —    | —                  | own (create/edit; delete drafts) | full  |
| Bookings, payments, refunds                                                                | —    | own (read)         | own courses (read)               | read  |
| Subscriptions, invoices, commissions, settlements, ledger                                  | —    | —                  | own (read)                       | read  |
| Conversations / messages                                                                   | —    | participant (read) | participant (read)               | read  |
| Notifications                                                                              | —    | own                | own                              | —     |
| Audit log                                                                                  | —    | —                  | —                                | read  |

Writes not listed go through server services / `SECURITY DEFINER` functions
added in the stage that owns them (see ARCHITECTURE.md §5).

## Migrations

| File                                      | Contents                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `…000100_foundation_helpers`              | `set_updated_at`, `prevent_mutation`, `is_localized_text`                |
| `…000200_enums`                           | All enum types                                                           |
| `…000300_catalog`                         | regions, locations, categories                                           |
| `…000400_users_and_profiles`              | users, parent/instructor profiles, children, role helpers & guards       |
| `…000500_courses`                         | courses, schedules, images, stats, course guard trigger                  |
| `…000600_subscriptions_and_settings`      | plans, add-ons, settings, subscriptions, invoices                        |
| `…000700_bookings_and_payments`           | bookings, payments, commissions, refunds, settlements, ledger            |
| `…000800_messaging_reviews_notifications` | conversations, messages, reviews, notifications                          |
| `…000900_audit_logs`                      | audit log                                                                |
| `…001000_row_level_security`              | RLS enablement and policies                                              |
| `20261206000100_marketplace_read_models`  | `today_il()`, `normalize_arabic()`, public views, `record_course_view()` |
| `20261207000100_accounts_and_rate_limits` | Sign-up provisioning trigger, e-mail sync, slug generator, e-mail guard, rate limiter |
| `20261208000100_instructor_management`    | Publication requirements, `submit_course`, plan quota, trial/plan functions, seat status, last-slot trigger, listing requires a subscription, `run_maintenance` |
| `20261209000100_bookings_flow`            | Booking/payment settings, seat-sync trigger, `course_booking_options`, `create_booking`, online payment + signed-result functions, refunds, instructor decisions, commission earn/reverse, ledger entries, hold release, `run_maintenance` (booking steps) |
| `20261210000100_administration`           | `assert_admin`, audit helper, audited `admin_*` functions (moderation, accounts, catalog, pricing, settings, payouts, instructor payments, refund follow-up), `instructor_settlements.adjustments_agorot` |
| `20261211000100_communication`            | Notification triggers, contact-detail detection, conversation / message / review functions, audited moderation, `run_notification_jobs()` |
| `20261212000100_privilege_hardening`      | Removes `TRUNCATE`/`REFERENCES`/`TRIGGER` on tables and all writes on views from `anon`/`authenticated` (SECURITY.md F-1) |
| `20261212000200_performance_indexes`      | Town-only search index; indexes on `bookings.child_id`, `refunds.payment_id`, `financial_ledger_entries.payment_id` |

Adding a migration: create `database/migrations/<YYYYMMDDHHMMSS>_<name>.sql`,
never edit an applied one, run `npm run test:db`, document it here.

## Marketplace read models (Stage 2)

Security-barrier views owned by the migration role, granted `select` to `anon`
and `authenticated`. They are the **only** place the public visibility rules live.

| View                         | Rows                                                                                                                       | Notes                                                                                                                                                      |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public_course_listings`     | Courses with status `published`/`full`, `end_date >= today_il()`, approved + active instructor, active category & location | Flattened category/location/instructor columns, `seats_left`, `weekly_schedule` (jsonb), `schedule_days` (smallint[]), normalized `search_text`, `is_demo` |
| `public_instructor_profiles` | Approved, active instructors                                                                                               | Phone/WhatsApp/e-mail/website are `NULL` unless `show_contact_info`                                                                                        |
| `public_reviews`             | Published reviews of approved instructors                                                                                  | Reviewer shown as first name + last-name initial («نور ع.»)                                                                                                |

Functions: `today_il()` (date in Asia/Jerusalem — expired courses leave search at
local midnight with no job), `normalize_arabic(text)` (search normalization),
`record_course_view(uuid)` (SECURITY DEFINER; increments `courses.view_count` and
`course_daily_stats.views` for publicly listed courses only).

## Accounts (Stage 3)

- **Provisioning** — `on_auth_user_created` (after insert on `auth.users`) runs
  `handle_new_auth_user()` (SECURITY DEFINER): from the sign-up metadata
  (`full_name`, `role`, `phone`, `location_slug`, `instructor_kind`,
  `display_name`) it creates `users` + `parent_profiles` or `instructor_profiles`
  (status `pending`, slug `coach-xxxxxxxx`) in the same transaction. The role can
  only be `parent` or `instructor` — anything else becomes `parent`; admins are
  never self-service. Rows without `full_name` (seeds, dashboard-created users)
  are ignored.
- **E-mail** — `on_auth_user_email_changed` keeps `users.email` equal to the login
  e-mail. Users can no longer change `users.email` themselves (guard trigger), so
  nobody can squat on another person's address.
- **Rate limiting** — `consume_rate_limit(bucket, limit, window_seconds)` records a
  hit and returns whether the bucket is within its limit. Execute is revoked from
  `anon`/`authenticated`; the server calls it in the trusted `system` scope.
- **Local auth columns** — the local stub adds `encrypted_password`,
  `email_confirmed_at`, `last_sign_in_at`, `raw_user_meta_data` … to `auth.users`
  (the same names Supabase uses) for the development provider.

## Instructor management (Stage 4)

Business errors are raised with SQLSTATE `P0001` (`P0002` = not found) and a
stable message code, translated to Arabic by the services.

| Function | Who | Effect |
| -------- | --- | ------ |
| `course_publication_issues(course)` | owner, admin, server | Missing requirement codes in fixed order: `title, description, category, location, ages, price, dates, ended, sessions, capacity, cover, schedule` (empty = publishable; inactive category/city count as missing) |
| `submit_course(course)` | owning instructor | From `draft`/`expired` only. Requires an approved profile, no issues, `instructor_has_listing_access`, and a free slot (`assert_course_quota`, locks the subscription row). → `pending_approval` (or `published` when `courses.require_admin_approval` is false). Errors: `course_incomplete:<codes>`, `instructor_not_approved`, `subscription_required`, `plan_limit_reached:<max>`, `invalid_transition:<status>` |
| `duplicate_course(course)` | owning instructor | New draft with the same content and weekly schedule (no dates, cover, bookings) |
| `start_instructor_trial(plan, addon)` | approved instructor | Once ever; `trial.enabled`, `trial.duration_months`; errors `trial_already_used`, `subscription_exists`, `trial_unavailable`, `plan_not_found` |
| `change_subscription_plan(plan)` | instructor | `plan_below_usage:<listed>` if the new plan allows fewer courses than are listed |
| `set_booking_addon(on)`, `set_subscription_cancellation(on)` | instructor | Toggle the add-on; cancel/resume at period end |
| `instructor_has_listing_access(instructor)` | authenticated | Trial running (`trial_ends_at > now()`) or active period |
| `run_maintenance()` | system only | Ended courses → `completed` (with confirmed/completed bookings) or `expired`; listed/submitted courses with issues → `draft` (`status_reason = requirements_missing`); ended trials → `past_due` (or `canceled` if requested); cancelled paid periods → `canceled`. Returns counts as jsonb |

Triggers and rules:

- `courses_guard_columns` (replaced): instructors may set only `draft` or
  `archived`; `completed` and `archived` are final for them; `status_reason`,
  `submitted_at`, `published_at`, seats, counters and ratings are system-managed.
- `courses_sync_seat_status`: `published` ↔ `full` follows `reserved_seats` vs `capacity`.
- `course_schedules_require_slot` (deferred constraint trigger): a listed or
  submitted course left without any weekly slot at commit returns to `draft`.
- `public_course_listings` additionally requires the instructor's running trial
  or active subscription.
- `courses.require_admin_approval` is now a public setting (the editor explains
  where a submission goes).
- Supabase only: `database/supabase/storage-policies.sql` creates the public
  `course-images` and `avatars` buckets and owner-folder upload/delete policies.

## Bookings & payments (Stage 5)

All functions are `SECURITY DEFINER` and check the caller themselves (inside them
`is_privileged()` is always true, so every check is explicit). Business errors use
`P0001` with stable codes, mapped to Arabic by `mapBookingError` / `mapPaymentError`.

| Function | Who | Effect |
| -------- | --- | ------ |
| `course_booking_options(course)` → jsonb | anyone | Releases expired holds first. `{available, reason: not_listed\|disabled\|addon_inactive\|full, options[], price, deposit, seats_left, hold_minutes, commission_rate_bps}`. Options: `full_online`; `deposit_online` when a deposit is set; `cash` when allowed |
| `create_booking(course, child, option, notes, idempotency_key)` → uuid | parent | Idempotent per key (`idempotency_conflict` if reused differently). Requires a phone on file (`phone_required`) and own child (`child_not_found`). Locks the course row, then: availability (`booking_unavailable:<reason>`), option (`payment_option_unavailable`), age at `greatest(start, today)` (`child_age_mismatch`), no active booking (`already_booked`). Snapshots price, deposit, online/offline amounts and commission; inserts a `pending` commission row |
| `start_online_payment(booking, method, provider)` → (payment_id, amount, kind) | parent (owner) | Full price, deposit, or (later) balance; cancels earlier pending attempts; booking `payment_status → pending`. `payment_hold_expired`, `payment_not_needed` |
| `attach_payment_reference(payment, ref)` | parent (owner) | Stores the provider's reference |
| `apply_payment_result(provider, ref, succeeded, reason)` → jsonb | **system only** (42501 otherwise) | `confirmed` (ledger `online_payment`, booking `confirmed` + `paid`/`deposit_paid`, commission earned), `failed`, `refund_required` (booking no longer awaiting payment), `already_processed` |
| `open_refund(payment, amount, reason)` | owner instructor / admin (via `cancel_booking`) | `invalid_refund_amount:<max>`; refund `processing`; audit entry |
| `open_system_refund(payment)`, `complete_refund(refund, ok, ref, failure)` | system | Late payments; provider verdict → ledger `refund` (negative), payment status `refunded` / `partially_refunded` |
| `confirm_booking(booking)` | owner instructor / admin | Pending **cash** bookings |
| `reject_booking(booking, reason)` | owner instructor / admin | Pending and not yet paid; reverses the pending commission |
| `cancel_booking(booking, reason, refund_agorot)` → refund id | parent: pending & unpaid only; owner instructor / admin: pending or confirmed | Frees the seat, reverses the commission (earned ones only if `billing.reverse_commission_on_cancel`), opens a refund (default: everything refundable); audit entry |
| `record_offline_payment(booking)` | owner instructor / admin | Cash price, or the balance after a deposit → `paid` (confirms a pending cash booking) |
| `release_expired_booking_holds(course)` | internal | Unpaid online `pending` bookings older than `bookings.payment_hold_minutes` → `canceled` (`payment_expired`) |
| `run_maintenance()` | system | + holds released, confirmed bookings of ended courses → `completed`, still-pending ones → `canceled` (`course_ended`) |

Triggers and rules:

- `bookings_sync_reserved_seats`: every insert / status change adds or frees one seat;
  the existing capacity CHECK makes overbooking impossible under concurrency.
- Commission ledger: earning writes a negative `commission` entry, reversing a positive
  `commission_reversal`; payments `online_payment` (+), refunds `refund` (−). The ledger
  stays append-only; balances are sums.
- New settings: `bookings.payment_hold_minutes` (30, public), `billing.reverse_commission_on_cancel` (true).
- `bookings_cancellation_fields` now allows a system cancellation (`payment_expired`,
  `course_ended`) without `canceled_by_role`.

## Administration (Stage 6)

Administrators read every table through RLS; they change data only through these
`SECURITY DEFINER` functions (granted to `authenticated`). Each starts with
`assert_admin()` (42501 `admin_required` for anyone else) and writes an `audit_logs`
row (`write_audit_change`: action, entity, before/after, metadata) in the same
transaction. Errors: `P0001` codes mapped by `mapAdminError`, `P0002` not found.

| Function | Effect / errors |
| -------- | --------------- |
| `admin_set_instructor_status(instructor, status, reason)` | pending → approved\|rejected, rejected → approved, approved → suspended, suspended → approved (`invalid_transition`); reason required to reject/suspend (`reason_required`); sets `approved_at/by`. Audit `instructor.<status>` |
| `admin_moderate_course(course, action, reason)` → status | `approve` (pending → published) and `reinstate` (suspended → published) check `instructor_not_approved`, `course_incomplete:<issues>`, `subscription_required`, `plan_limit_reached:<n>`; `reject` (pending → draft) and `suspend` (pending/published/full → suspended) need a reason. Audit `course.approved\|rejected\|suspended\|reinstated` |
| `admin_set_account_status(user, status, reason)` | `cannot_change_self`; reason to suspend; suspending an instructor also suspends an approved profile. Audit `account.suspended\|reactivated` |
| `admin_save_category / admin_save_region / admin_save_location(...)` → id | Insert when id is null, else update. `slug_taken`, `region_inactive`, `in_use:<n>` (deactivating a category/city used by pending or listed courses, or a region with active cities). Audit `<entity>.created\|updated` |
| `admin_update_plan(...)`, `admin_update_addon(...)` | Price, names, limit, order, availability; `last_active_plan`. Audit `plan.updated`, `addon.updated` |
| `admin_update_setting(key, value)` | `setting_not_found` (P0002), `invalid_setting_value` (JSON type differs); no-op when unchanged; sets `updated_by`. Audit `settings.updated` |
| `admin_record_payout(instructor, reference, notes)` → settlement id | `reference_required`, `nothing_to_pay`. Inserts a `paid` settlement (period and gross/commission/refunds/adjustments since the last payout) and a `settlement_payout` ledger entry of −balance. Audit `settlement.paid` |
| `admin_record_instructor_payment(instructor, amount, reference)` | Instructor owes commission (negative balance); `invalid_amount:<owed>`. Ledger `adjustment` (+). Audit `ledger.instructor_payment` |
| `admin_retry_refund(refund)` | failed → processing (the service then calls the provider). Audit `refund.retried` |
| `admin_complete_refund_manually(refund, reference)` | failed/processing → completed via `complete_refund` (`manual:<ref>`). Audit `refund.completed_manually` |

Internal helpers (not executable by clients): `write_audit_change`, `require_reason`,
`catalog_usage`, `instructor_ledger_balance`.

The settlements net-payout CHECK is now `net = gross − commission − refunds + adjustments`.

## Communication & reviews (Stage 7)

Migration `20261211000100_communication`. Notifications are written **only by triggers and the
scheduled job** (ADR-17), so every path (parent, instructor, administrator, system) notifies the
same way; users only read and mark them read.

| Function / trigger | Effect / errors |
| ------------------ | --------------- |
| `notify(user, type, title, body, link, data)` (internal) | Inserts a notification (`created_at = clock_timestamp()`); link must be an in-app path |
| `mark_notifications_read(ids uuid[] = null)` → count | Own notifications only; `null` = all |
| trigger `bookings_notify` | cash request → instructor `booking.requested`; confirmed → parent `booking.confirmed` (+ instructor `booking.paid` when paid online); rejected / canceled → the other side (data: `by`, `reason`); completed → parent `review.invite` |
| triggers `refunds_notify`, `instructor_profiles_notify`, `courses_notify` | `refund.completed`; `instructor.approved\|rejected\|suspended\|reinstated`; `course.approved\|returned\|suspended\|reinstated` |
| `detect_contact_details(text)` → text[] | `phone` (Israeli pattern or 10+ digits, Arabic-Indic digits and separators normalised), `email`, `link`, `social` (WhatsApp/Telegram/Instagram… in Arabic, Hebrew or English) |
| `start_conversation(instructor, course, body)` → id | Parents only (42501 `parents_only`); instructor must be public (`instructor_not_found`); course must be the instructor's and listed or booked by the parent (`course_not_found`); one thread per parent + instructor + course |
| `send_message(conversation, body)` → `{message_id, status, flags}` | Participants only (`conversation_not_found` P0002); `conversation_locked`, `message_empty`, `message_too_long` (> 2000), `recipient_unavailable`. Held as `flagged` when `messaging.contact_restrictions_enabled` is on, the instructor has the booking add-on and contact details are detected |
| `mark_conversation_read(conversation)` | Sets the caller's `*_last_read_at`; also marks its message notifications read |
| trigger `messages_notify` | Recipient gets `message.received` when a message becomes visible (insert, or approved) — once per conversation while unread |
| `booking_can_review(booking)` | Completed, or confirmed and the course has started |
| `submit_review(booking, rating, comment)` → id | Create or edit (one per parent + course). `parents_only`, `booking_not_found`, `review_not_allowed`, `invalid_rating`, `comment_too_long`, `review_hidden` |
| `reply_to_review(review, reply)` | The course's instructor; empty removes the reply; `reply_too_long`, `review_not_found` |
| `report_review(review, reason)` | The instructor; published and not already reported; `reason_required` |
| triggers `reviews_refresh_ratings`, `reviews_notify` | Rating caches on `courses` and `instructor_profiles` from published reviews; `review.received` (instructor), `review.replied` (parent) |
| `admin_moderate_message(message, approve\|hide, reason)` | flagged → visible / any → hidden. Audit `message.approved\|hidden` |
| `admin_set_conversation_lock(conversation, locked, reason)` | Reason required to lock. Audit `conversation.locked\|unlocked` |
| `admin_moderate_review(review, hide\|publish\|dismiss, reason)` | hide (reason) clears the report; publish (hidden → published); dismiss (`invalid_transition:not_reported`). Audit `review.hidden\|published\|report_dismissed` |
| `run_notification_jobs()` → counts (system scope only) | Trial reminders at each `trial.reminder_days_before_end` threshold (once per subscription and threshold, `trial.ending`); reply reminders when a parent's last visible message is older than `messaging.response_reminder_hours` and under 14 days (once per message, `message.reminder`); deletes **read** notifications older than 180 days |

New review columns: `reported_at`, `report_reason`, `moderation_reason`. RLS on `messages` now
shows participants the visible messages plus their own (held/hidden), and administrators everything.

## Privileges (Stage 8)

`tests/integration/database/privileges.test.ts` keeps allowlists of the functions `anon` and
`authenticated` may execute, checks that every `SECURITY DEFINER` function pins `search_path`,
that server-only functions (payments, refunds, jobs, audit writes) are not executable by API
roles, and that no API role holds privileges RLS cannot guard. A new callable function fails
the test until it is reviewed and added — see [SECURITY.md](SECURITY.md#3-database-privileges-tested).

## Seeds

- `database/seeds/0001_reference_data.sql` — **real** configuration: Triangle region,
  Baqa al-Gharbiyye / Jatt / Zemer, 16 categories, plans (₪10/₪20/₪30), booking add-on
  (₪20), settings (10% commission, 6-month trial). Idempotent; never overwrites admin edits.
- `database/seeds/demo/0001_demo_data.sql` — fictional demonstration data: 12 instructors
  (one pending), 6 parents, 10 children, 37 courses (28 public; the rest draft, pending,
  suspended, expired, completed or owned by the pending instructor — useful for testing
  visibility), 31 bookings with commission snapshots, matching payments (simulated `demo-…` references or cash) and ledger entries, deposits on 4 courses, 10 reviews. Dates are relative to
  the load date. Ids follow `d0000000-0000-4000-8000-…`, e-mails `@demo.nashat.invalid`,
  `users.is_demo = true`. Idempotent. Covers: `public/demo/covers/` (generated).
  Demo logins (local provider only): every demo account has the password
  `demo-1234`; `demo-100@…` is a demo administrator.
- `database/seeds/demo/0002_demo_communication.sql` — three demo conversations (one with an
  unread follow-up, one unanswered for 30 hours, one with a message held for containing a
  phone number), a review reported by its instructor, and a finished course (1034) that parent
  `demo-206` can still review, with its invitation notification.
- `database/seeds/demo/purge_demo_data.sql` — removes every demo row (sets the
  transaction-local flag `nashat.allow_demo_purge` so append-only tables accept the
  cascade). Real data is never touched. Commands: `npm run db:demo`, `npm run db:demo:purge`.

## Local verification

`npm run test:db` creates a throwaway database on a local PostgreSQL, loads
`database/local/supabase-stub.sql` (emulates `auth.users`, `auth.uid()` and the
API roles), applies all migrations, runs reference + demo seeds twice (idempotency), checks the
demo purge on a scratch copy, and executes `tests/integration/database`
(constraints, append-only tables, RLS, guard triggers).

The same migrations also build the embedded development database (PGlite), and
`tests/integration/marketplace` runs search/visibility/RLS tests against it on
every `npm test`.
