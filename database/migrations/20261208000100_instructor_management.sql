-- =============================================================================
-- Migration: instructor management (Stage 4)
-- Owner   : features/courses (publication), features/subscriptions
--
-- 1. Publication requirements checked in ONE place (course_publication_issues),
--    including the cross-table rule "at least one weekly schedule slot".
-- 2. Submitting a course goes through submit_course() (SECURITY DEFINER): it
--    checks the requirements, the instructor's approval, an active
--    subscription/trial and the plan's active-course limit (with a row lock,
--    so two concurrent submissions can't both take the last slot).
-- 3. Instructors can only move their own courses to draft or archived directly
--    (guard trigger); completed courses keep their history.
-- 4. Free trial and plan management functions for instructors.
-- 5. Marketplace listing requires an active trial or subscription.
-- 6. run_maintenance(): scheduled job for ended courses, courses that no longer
--    meet the requirements, and ended trials.
-- Errors raised for business rules use SQLSTATE P0001 and a stable message
-- code ("course_incomplete:title,price"), mapped to Arabic messages by the app.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Subscription access
-- -----------------------------------------------------------------------------

-- Whether the instructor currently has a running trial or paid subscription.
create or replace function public.instructor_has_listing_access(p_instructor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.instructor_subscriptions s
    where s.instructor_id = p_instructor_id
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
      )
  );
$$;

comment on function public.instructor_has_listing_access(uuid) is
  'True while the instructor has a running free trial or an active paid subscription.';

-- Typed read of an admin-editable setting (falls back to the given default).
create or replace function public.setting_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (s.value)::text::boolean from public.platform_settings s where s.key = p_key), p_default);
$$;

create or replace function public.setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (s.value)::text::integer from public.platform_settings s where s.key = p_key), p_default);
$$;

revoke execute on function public.setting_bool(text, boolean), public.setting_int(text, integer)
  from public, anon, authenticated;

-- The instructor dashboard explains where a submitted course goes.
update public.platform_settings set is_public = true where key = 'courses.require_admin_approval';

-- -----------------------------------------------------------------------------
-- Publication requirements
-- -----------------------------------------------------------------------------

-- Missing/invalid requirement codes for a course (empty array = publishable).
-- Codes: title, description, category, location, ages, price, dates, ended,
-- sessions, capacity, cover, schedule. Mirrored for instant feedback in
-- src/features/courses/domain/publication.ts.
create or replace function public.course_publication_issues(p_course_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.courses%rowtype;
  issues text[] := '{}';
begin
  select * into c from public.courses where id = p_course_id;
  if not found then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;
  -- is_privileged() is always true inside SECURITY DEFINER, so check the
  -- caller explicitly: the owner, an admin, or a server context with no user.
  if auth.uid() is not null and c.instructor_id <> auth.uid() and not public.is_admin() then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  if c.title is null then issues := array_append(issues, 'title'); end if;
  if c.description is null then issues := array_append(issues, 'description'); end if;
  if c.category_id is null
     or not exists (select 1 from public.categories x where x.id = c.category_id and x.is_active) then
    issues := array_append(issues, 'category');
  end if;
  if c.location_id is null
     or not exists (select 1 from public.locations x where x.id = c.location_id and x.is_active) then
    issues := array_append(issues, 'location');
  end if;
  if c.min_age is null or c.max_age is null then issues := array_append(issues, 'ages'); end if;
  if c.price_agorot is null then issues := array_append(issues, 'price'); end if;
  if c.start_date is null or c.end_date is null then
    issues := array_append(issues, 'dates');
  elsif c.end_date < public.today_il() then
    issues := array_append(issues, 'ended');
  end if;
  if c.sessions_count is null then issues := array_append(issues, 'sessions'); end if;
  if c.capacity is null then issues := array_append(issues, 'capacity'); end if;
  if c.cover_image_path is null then issues := array_append(issues, 'cover'); end if;
  if not exists (select 1 from public.course_schedules s where s.course_id = c.id) then
    issues := array_append(issues, 'schedule');
  end if;
  return issues;
end;
$$;

revoke execute on function public.course_publication_issues(uuid) from public, anon;
grant execute on function public.course_publication_issues(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Course guard: instructors may only move their courses to draft or archived.
-- Submission (→ pending_approval / published) goes through submit_course().
-- Completed and archived courses are final: they are reused by duplication.
-- -----------------------------------------------------------------------------
create or replace function public.courses_guard_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;

  if public.is_privileged() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.reserved_seats <> 0 or new.view_count <> 0 or new.rating_count <> 0 then
      raise exception 'New courses must be created as drafts' using errcode = '42501';
    end if;
    return new;
  end if;

  if old.status = 'suspended' then
    raise exception 'Suspended courses can only be changed by an administrator' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if new.status not in ('draft', 'archived') then
      raise exception 'Instructors cannot set course status to %', new.status using errcode = '42501';
    end if;
    -- Completed and archived courses keep their history (bookings, reviews):
    -- they are reused by duplicating them, never by reopening them.
    if old.status in ('completed', 'archived') and new.status <> 'archived' then
      raise exception 'Completed or archived courses cannot be reopened' using errcode = '42501';
    end if;
  end if;

  if (new.instructor_id, new.reserved_seats, new.view_count, new.rating_average, new.rating_count,
      new.published_at, new.submitted_at)
     is distinct from
     (old.instructor_id, old.reserved_seats, old.view_count, old.rating_average, old.rating_count,
      old.published_at, old.submitted_at) then
    raise exception 'System-managed course fields cannot be changed directly' using errcode = '42501';
  end if;

  -- status_reason is written by the platform; instructors may only clear it.
  if new.status_reason is distinct from old.status_reason and new.status_reason is not null then
    raise exception 'System-managed course fields cannot be changed directly' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- "full" follows the seats: a full course reopens when capacity grows or a
-- booking is released, and a published course becomes full when the last seat
-- is taken. Runs after courses_guard_columns (triggers fire alphabetically).
create or replace function public.courses_sync_seat_status()
returns trigger
language plpgsql
as $$
begin
  if new.capacity is null then
    return new;
  end if;
  if new.status = 'published' and new.reserved_seats >= new.capacity then
    new.status := 'full';
    new.status_changed_at := now();
  elsif new.status = 'full' and new.reserved_seats < new.capacity then
    new.status := 'published';
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists courses_sync_seat_status on public.courses;
create trigger courses_sync_seat_status before update of capacity, reserved_seats, status on public.courses
  for each row execute function public.courses_sync_seat_status();

-- A listed or submitted course whose last schedule slot is removed goes back
-- to draft. Checked at commit (deferred), so replacing the whole schedule in
-- one transaction never unpublishes the course.
create or replace function public.course_schedules_require_slot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.courses c
     set status = 'draft', status_reason = 'requirements_missing'
   where c.id = old.course_id
     and c.status in ('pending_approval', 'published', 'full')
     and not exists (select 1 from public.course_schedules s where s.course_id = c.id);
  return null;
end;
$$;

drop trigger if exists course_schedules_require_slot on public.course_schedules;
create constraint trigger course_schedules_require_slot
  after delete on public.course_schedules
  deferrable initially deferred
  for each row execute function public.course_schedules_require_slot();

revoke execute on function public.course_schedules_require_slot() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Plan limit
-- -----------------------------------------------------------------------------

-- Raises plan_limit_reached when the instructor can't list one more course.
-- Locks the instructor's open subscription so concurrent submissions serialize.
create or replace function public.assert_course_quota(p_instructor_id uuid, p_course_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_courses integer;
  listed integer;
begin
  if not public.instructor_has_listing_access(p_instructor_id) then
    raise exception 'subscription_required' using errcode = 'P0001';
  end if;

  select p.max_active_courses into max_courses
  from public.instructor_subscriptions s
  join public.subscription_plans p on p.id = s.plan_id
  where s.instructor_id = p_instructor_id and s.status in ('trialing', 'active')
  for update of s;

  if max_courses is null then
    return; -- unlimited plan
  end if;

  select count(*) into listed
  from public.courses c
  where c.instructor_id = p_instructor_id
    and c.status in ('published', 'full')
    and c.id <> p_course_id;

  if listed >= max_courses then
    raise exception 'plan_limit_reached:%', max_courses using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.assert_course_quota(uuid, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Submission
-- -----------------------------------------------------------------------------

-- Submits the caller's course. Returns the new status: 'pending_approval' when
-- courses.require_admin_approval is on, otherwise 'published'.
create or replace function public.submit_course(p_course_id uuid)
returns public.course_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses%rowtype;
  issues text[];
  next_status public.course_status;
begin
  select * into c from public.courses where id = p_course_id for update;
  if not found or c.instructor_id is distinct from auth.uid() then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;
  if public.current_user_role() is distinct from 'instructor' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if c.status not in ('draft', 'expired') then
    raise exception 'invalid_transition:%', c.status using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.instructor_profiles p where p.user_id = c.instructor_id and p.status = 'approved'
  ) then
    raise exception 'instructor_not_approved' using errcode = 'P0001';
  end if;

  issues := public.course_publication_issues(p_course_id);
  if cardinality(issues) > 0 then
    raise exception 'course_incomplete:%', array_to_string(issues, ',') using errcode = 'P0001';
  end if;

  perform public.assert_course_quota(c.instructor_id, c.id);

  if public.setting_bool('courses.require_admin_approval', true) then
    next_status := 'pending_approval';
    update public.courses
       set status = next_status, submitted_at = now(), status_reason = null
     where id = p_course_id;
  else
    next_status := 'published';
    update public.courses
       set status = next_status, submitted_at = now(), published_at = now(), status_reason = null
     where id = p_course_id;
  end if;

  -- The seat trigger may turn a course with no free seats into 'full'.
  select status into next_status from public.courses where id = p_course_id;
  return next_status;
end;
$$;

revoke execute on function public.submit_course(uuid) from public, anon;
grant execute on function public.submit_course(uuid) to authenticated;

-- Copies one of the caller's courses into a new draft (schedule included; no
-- dates, cover or bookings), e.g. to run the same course again next term.
create or replace function public.duplicate_course(p_course_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses%rowtype;
  new_id uuid;
begin
  select * into c from public.courses where id = p_course_id;
  if not found or c.instructor_id is distinct from auth.uid()
     or public.current_user_role() is distinct from 'instructor' then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  insert into public.courses (
    instructor_id, category_id, location_id, title, summary, description, venue_name, venue_address,
    min_age, max_age, price_agorot, sessions_count, capacity
  ) values (
    c.instructor_id, c.category_id, c.location_id, c.title, c.summary, c.description, c.venue_name,
    c.venue_address, c.min_age, c.max_age, c.price_agorot, c.sessions_count, c.capacity
  )
  returning id into new_id;

  insert into public.course_schedules (course_id, day_of_week, start_time, end_time)
  select new_id, s.day_of_week, s.start_time, s.end_time
  from public.course_schedules s where s.course_id = p_course_id;

  return new_id;
end;
$$;

revoke execute on function public.duplicate_course(uuid) from public, anon;
grant execute on function public.duplicate_course(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Free trial and plan management (caller = the instructor)
-- -----------------------------------------------------------------------------

create or replace function public.require_instructor_caller()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.current_user_role() is distinct from 'instructor' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

revoke execute on function public.require_instructor_caller() from public, anon, authenticated;

-- Starts the free trial (once per instructor, approved profiles only) on the
-- plan chosen for afterwards. Trial length comes from trial.duration_months.
create or replace function public.start_instructor_trial(p_plan_code text, p_with_booking_addon boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_instructor_caller();
  plan uuid;
  months integer;
  subscription uuid;
begin
  if not exists (select 1 from public.instructor_profiles p where p.user_id = me and p.status = 'approved') then
    raise exception 'instructor_not_approved' using errcode = 'P0001';
  end if;
  if not public.setting_bool('trial.enabled', true) then
    raise exception 'trial_unavailable' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.instructor_subscriptions s where s.instructor_id = me and s.trial_starts_at is not null) then
    raise exception 'trial_already_used' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.instructor_subscriptions s
    where s.instructor_id = me and s.status in ('trialing', 'active', 'past_due')
  ) then
    raise exception 'subscription_exists' using errcode = 'P0001';
  end if;

  select id into plan from public.subscription_plans where code = p_plan_code and is_active;
  if plan is null then
    raise exception 'plan_not_found' using errcode = 'P0001';
  end if;

  months := public.setting_int('trial.duration_months', 6);
  if months < 1 then
    raise exception 'trial_unavailable' using errcode = 'P0001';
  end if;

  insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
  values (me, plan, 'trialing', now(), now() + make_interval(months => months))
  returning id into subscription;

  if p_with_booking_addon then
    insert into public.instructor_subscription_addons (subscription_id, addon_id)
    select subscription, a.id from public.subscription_addons a where a.code = 'booking_payments' and a.is_active;
  end if;

  return subscription;
exception
  when unique_violation then
    raise exception 'subscription_exists' using errcode = 'P0001';
end;
$$;

-- Switches the plan of the open subscription. Moving to a smaller plan than
-- the number of listed courses is refused (archive courses first).
create or replace function public.change_subscription_plan(p_plan_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_instructor_caller();
  sub public.instructor_subscriptions%rowtype;
  target public.subscription_plans%rowtype;
  listed integer;
begin
  select * into sub from public.instructor_subscriptions s
  where s.instructor_id = me and s.status in ('trialing', 'active', 'past_due')
  for update;
  if not found then
    raise exception 'subscription_required' using errcode = 'P0001';
  end if;

  select * into target from public.subscription_plans where code = p_plan_code and is_active;
  if not found then
    raise exception 'plan_not_found' using errcode = 'P0001';
  end if;

  select count(*) into listed from public.courses c
  where c.instructor_id = me and c.status in ('published', 'full');
  if target.max_active_courses is not null and listed > target.max_active_courses then
    raise exception 'plan_below_usage:%', listed using errcode = 'P0001';
  end if;

  update public.instructor_subscriptions set plan_id = target.id where id = sub.id;
end;
$$;

-- Turns the booking & payments add-on on or off for the open subscription.
create or replace function public.set_booking_addon(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_instructor_caller();
  sub uuid;
  addon uuid;
begin
  select s.id into sub from public.instructor_subscriptions s
  where s.instructor_id = me and s.status in ('trialing', 'active', 'past_due')
  for update;
  if sub is null then
    raise exception 'subscription_required' using errcode = 'P0001';
  end if;
  select a.id into addon from public.subscription_addons a where a.code = 'booking_payments' and a.is_active;
  if addon is null then
    raise exception 'addon_unavailable' using errcode = 'P0001';
  end if;

  if p_enabled then
    insert into public.instructor_subscription_addons (subscription_id, addon_id)
    values (sub, addon)
    on conflict (subscription_id, addon_id) where status = 'active' do nothing;
  else
    update public.instructor_subscription_addons
       set status = 'canceled', canceled_at = now()
     where subscription_id = sub and addon_id = addon and status = 'active';
  end if;
end;
$$;

-- Cancels (or resumes) the subscription at the end of the trial/period.
create or replace function public.set_subscription_cancellation(p_cancel boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.require_instructor_caller();
begin
  update public.instructor_subscriptions s
     set cancel_at_period_end = p_cancel
   where s.instructor_id = me and s.status in ('trialing', 'active');
  if not found then
    raise exception 'subscription_required' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function
  public.start_instructor_trial(text, boolean),
  public.change_subscription_plan(text),
  public.set_booking_addon(boolean),
  public.set_subscription_cancellation(boolean)
  from public, anon;
grant execute on function
  public.start_instructor_trial(text, boolean),
  public.change_subscription_plan(text),
  public.set_booking_addon(boolean),
  public.set_subscription_cancellation(boolean)
  to authenticated;

-- -----------------------------------------------------------------------------
-- Marketplace: listing requires a running trial or subscription.
-- (Same columns as before; one more condition.)
-- -----------------------------------------------------------------------------
create or replace view public.public_course_listings
with (security_invoker = false, security_barrier = true)
as
select
  c.id,
  c.title,
  c.summary,
  c.description,
  c.venue_name,
  c.venue_address,
  c.min_age,
  c.max_age,
  c.price_agorot,
  c.currency,
  c.start_date,
  c.end_date,
  c.sessions_count,
  c.capacity,
  c.reserved_seats,
  greatest(c.capacity - c.reserved_seats, 0)::int as seats_left,
  c.status,
  c.cover_image_path,
  c.booking_enabled,
  c.published_at,
  c.created_at,
  cat.id as category_id,
  cat.slug as category_slug,
  cat.name as category_name,
  cat.icon as category_icon,
  loc.id as location_id,
  loc.slug as location_slug,
  loc.name as location_name,
  ip.user_id as instructor_id,
  ip.slug as instructor_slug,
  ip.display_name as instructor_name,
  ip.kind as instructor_kind,
  ip.avatar_path as instructor_avatar_path,
  ip.rating_average as instructor_rating_average,
  ip.rating_count as instructor_rating_count,
  coalesce(sched.slots, '[]'::jsonb) as weekly_schedule,
  coalesce(sched.days, '{}'::smallint[]) as schedule_days,
  public.normalize_arabic(concat_ws(' ', c.title, c.summary, c.description, ip.display_name,
                                    cat.name ->> 'ar', loc.name ->> 'ar', c.venue_name)) as search_text,
  u.is_demo
from public.courses c
join public.instructor_profiles ip on ip.user_id = c.instructor_id and ip.status = 'approved'
join public.users u on u.id = ip.user_id and u.status = 'active' and u.deleted_at is null
join public.categories cat on cat.id = c.category_id and cat.is_active
join public.locations loc on loc.id = c.location_id and loc.is_active
left join lateral (
  select
    jsonb_agg(
      jsonb_build_object('day', s.day_of_week, 'start', to_char(s.start_time, 'HH24:MI'), 'end', to_char(s.end_time, 'HH24:MI'))
      order by s.day_of_week, s.start_time
    ) as slots,
    array_agg(distinct s.day_of_week order by s.day_of_week) as days
  from public.course_schedules s
  where s.course_id = c.id
) sched on true
where c.status in ('published', 'full')
  and c.end_date >= public.today_il()
  and exists (
    select 1
    from public.instructor_subscriptions sub
    where sub.instructor_id = c.instructor_id
      and (
        (sub.status = 'trialing' and sub.trial_ends_at > now())
        or (sub.status = 'active' and (sub.current_period_end is null or sub.current_period_end > now()))
      )
  );

-- -----------------------------------------------------------------------------
-- Scheduled maintenance (system only; /api/cron/maintenance)
-- -----------------------------------------------------------------------------
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ended_completed integer;
  ended_expired integer;
  reverted integer;
  trials_ended integer;
  periods_ended integer;
begin
  -- 1. Courses past their end date: completed with registrations, expired without.
  with ended as (
    update public.courses c
       set status = case
             when exists (
               select 1 from public.bookings b
               where b.course_id = c.id and b.status in ('confirmed', 'completed')
             ) and c.status <> 'pending_approval' then 'completed'::public.course_status
             else 'expired'::public.course_status
           end,
           status_reason = 'ended'
     where c.status in ('pending_approval', 'published', 'full')
       and c.end_date < public.today_il()
    returning c.status
  )
  select count(*) filter (where status = 'completed'), count(*) filter (where status = 'expired')
    into ended_completed, ended_expired
  from ended;

  -- 2. Listed/submitted courses that no longer meet the requirements.
  update public.courses c
     set status = 'draft', status_reason = 'requirements_missing'
   where c.status in ('pending_approval', 'published', 'full')
     and cardinality(public.course_publication_issues(c.id)) > 0;
  get diagnostics reverted = row_count;

  -- 3. Ended trials: canceled when the instructor asked so, otherwise waiting
  --    for payment (past_due). Courses stay as they are but leave the
  --    marketplace until a subscription is active again.
  update public.instructor_subscriptions s
     set status = case when s.cancel_at_period_end then 'canceled'::public.subscription_status
                       else 'past_due'::public.subscription_status end,
         canceled_at = case when s.cancel_at_period_end then now() else s.canceled_at end
   where s.status = 'trialing' and s.trial_ends_at <= now();
  get diagnostics trials_ended = row_count;

  -- 4. Paid periods that ended with a cancellation request.
  update public.instructor_subscriptions s
     set status = 'canceled', canceled_at = now()
   where s.status = 'active' and s.cancel_at_period_end and s.current_period_end <= now();
  get diagnostics periods_ended = row_count;

  return jsonb_build_object(
    'courses_completed', ended_completed,
    'courses_expired', ended_expired,
    'courses_reverted_to_draft', reverted,
    'trials_ended', trials_ended,
    'subscriptions_canceled', periods_ended
  );
end;
$$;

revoke execute on function public.run_maintenance() from public, anon, authenticated;
revoke execute on function public.instructor_has_listing_access(uuid) from public, anon;
grant execute on function public.instructor_has_listing_access(uuid) to authenticated;
