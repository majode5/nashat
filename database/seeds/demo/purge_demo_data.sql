-- =============================================================================
-- Removes ALL demonstration data (accounts with users.is_demo = true and
-- everything that belongs to them). Real data and the schema are untouched.
-- Usage: psql "$DATABASE_URL" -f database/seeds/demo/purge_demo_data.sql
-- =============================================================================

begin;

-- Allows deleting demo rows from append-only tables (ledger) in THIS transaction only.
set local nashat.allow_demo_purge = 'on';

create temporary table demo_users on commit drop as
  select id from public.users where is_demo;

create temporary table demo_courses on commit drop as
  select id from public.courses where instructor_id in (select id from demo_users);

create temporary table demo_bookings on commit drop as
  select id from public.bookings
  where parent_id in (select id from demo_users)
     or instructor_id in (select id from demo_users)
     or course_id in (select id from demo_courses);

delete from public.reviews
  where parent_id in (select id from demo_users) or instructor_id in (select id from demo_users)
     or course_id in (select id from demo_courses);
delete from public.conversations
  where parent_id in (select id from demo_users) or instructor_id in (select id from demo_users);
delete from public.financial_ledger_entries
  where instructor_id in (select id from demo_users) or booking_id in (select id from demo_bookings);
delete from public.refunds where booking_id in (select id from demo_bookings);
delete from public.payments where booking_id in (select id from demo_bookings);
delete from public.commissions where booking_id in (select id from demo_bookings);
delete from public.bookings where id in (select id from demo_bookings);
delete from public.instructor_settlements where instructor_id in (select id from demo_users);
delete from public.subscription_invoices where instructor_id in (select id from demo_users);
delete from public.instructor_subscriptions where instructor_id in (select id from demo_users);
delete from public.courses where id in (select id from demo_courses);
-- Cascades to public.users, profiles, children and notifications.
delete from auth.users where id in (select id from demo_users);

commit;
