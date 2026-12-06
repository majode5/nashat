-- =============================================================================
-- Migration: administration (Stage 6)
-- Owner   : features/administration
--
-- Every administrative write goes through one of the SECURITY DEFINER
-- functions below. Each one checks the caller is an administrator itself
-- (inside a definer function is_privileged() is always true), validates the
-- transition, and writes an audit_logs entry with the before/after state in
-- the same transaction. Business errors: P0001 with a stable code, P0002 not
-- found, 42501 not an administrator.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- Returns the administrator's id, or raises 42501.
create or replace function public.assert_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Audit entry with the state before and after a change.
create or replace function public.write_audit_change(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_before jsonb,
  p_after jsonb,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, before_data, after_data, metadata)
  values (auth.uid(), public.current_user_role(), p_action, p_entity_type, p_entity_id, p_before, p_after,
          coalesce(p_metadata, '{}'::jsonb));
$$;

-- A required free-text reason (1–1000 characters after trimming).
create or replace function public.require_reason(p_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) = 0 then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;
  return left(btrim(p_reason), 1000);
end;
$$;

-- -----------------------------------------------------------------------------
-- Instructor moderation
-- -----------------------------------------------------------------------------
--   pending   → approved | rejected
--   rejected  → approved
--   approved  → suspended
--   suspended → approved
-- Only approved instructors appear in the marketplace (public views).
create or replace function public.admin_set_instructor_status(
  p_instructor_id uuid,
  p_status public.instructor_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  p public.instructor_profiles%rowtype;
  reason text;
begin
  select * into p from public.instructor_profiles where user_id = p_instructor_id for update;
  if not found then
    raise exception 'instructor_not_found' using errcode = 'P0002';
  end if;
  if not (
    (p.status = 'pending' and p_status in ('approved', 'rejected'))
    or (p.status = 'rejected' and p_status = 'approved')
    or (p.status = 'approved' and p_status = 'suspended')
    or (p.status = 'suspended' and p_status = 'approved')
  ) then
    raise exception 'invalid_transition:%', p.status using errcode = 'P0001';
  end if;
  if p_status in ('rejected', 'suspended') then
    reason := public.require_reason(p_reason);
  end if;

  update public.instructor_profiles
     set status = p_status,
         status_reason = reason,
         approved_at = case when p_status = 'approved' then now() else approved_at end,
         approved_by = case when p_status = 'approved' then me else approved_by end
   where user_id = p_instructor_id;

  perform public.write_audit_change(
    'instructor.' || p_status::text, 'instructor', p_instructor_id::text,
    jsonb_build_object('status', p.status, 'status_reason', p.status_reason),
    jsonb_build_object('status', p_status, 'status_reason', reason));
end;
$$;

-- -----------------------------------------------------------------------------
-- Course moderation
-- -----------------------------------------------------------------------------
--   approve   : pending_approval → published (same checks as a direct publication:
--               approved instructor, no publication issues, listing access and a
--               free plan slot — other courses may have been approved meanwhile)
--   reject    : pending_approval → draft, with the reason for the instructor
--   suspend   : pending_approval | published | full → suspended (reason required)
--   reinstate : suspended → published, after the same checks as approve
-- Returns the resulting status (the seat trigger turns a course without free
-- seats into 'full').
create or replace function public.admin_moderate_course(p_course_id uuid, p_action text, p_reason text default null)
returns public.course_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  c public.courses%rowtype;
  issues text[];
  reason text;
  next_status public.course_status;
begin
  select * into c from public.courses where id = p_course_id for update;
  if not found then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  if p_action in ('approve', 'reinstate') then
    if (p_action = 'approve' and c.status <> 'pending_approval')
       or (p_action = 'reinstate' and c.status <> 'suspended') then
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
    update public.courses
       set status = 'published', status_reason = null, published_at = coalesce(published_at, now())
     where id = p_course_id;
  elsif p_action = 'reject' then
    if c.status <> 'pending_approval' then
      raise exception 'invalid_transition:%', c.status using errcode = 'P0001';
    end if;
    reason := public.require_reason(p_reason);
    update public.courses set status = 'draft', status_reason = reason where id = p_course_id;
  elsif p_action = 'suspend' then
    if c.status not in ('pending_approval', 'published', 'full') then
      raise exception 'invalid_transition:%', c.status using errcode = 'P0001';
    end if;
    reason := public.require_reason(p_reason);
    update public.courses set status = 'suspended', status_reason = reason where id = p_course_id;
  else
    raise exception 'unknown_action' using errcode = 'P0001';
  end if;

  select status into next_status from public.courses where id = p_course_id;
  perform public.write_audit_change(
    'course.' || case p_action when 'approve' then 'approved' when 'reject' then 'rejected'
                               when 'suspend' then 'suspended' else 'reinstated' end,
    'course', p_course_id::text,
    jsonb_build_object('status', c.status, 'status_reason', c.status_reason),
    jsonb_build_object('status', next_status, 'status_reason', reason),
    jsonb_build_object('instructor_id', c.instructor_id, 'title', c.title));
  return next_status;
end;
$$;

-- -----------------------------------------------------------------------------
-- Accounts
-- -----------------------------------------------------------------------------
-- A suspended account cannot sign in or act (current_user_role() is NULL for
-- it). Suspending an instructor's account also suspends an approved
-- instructor profile, so their courses leave the marketplace; reactivating the
-- account leaves the profile suspended until an administrator reinstates it.
create or replace function public.admin_set_account_status(
  p_user_id uuid,
  p_status public.account_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  u public.users%rowtype;
  reason text;
begin
  if p_user_id = me then
    raise exception 'cannot_change_self' using errcode = 'P0001';
  end if;
  select * into u from public.users where id = p_user_id and deleted_at is null for update;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  if u.status = p_status then
    raise exception 'invalid_transition:%', u.status using errcode = 'P0001';
  end if;
  if p_status = 'suspended' then
    reason := public.require_reason(p_reason);
  end if;

  update public.users set status = p_status where id = p_user_id;

  if p_status = 'suspended' and u.role = 'instructor' then
    update public.instructor_profiles
       set status = 'suspended', status_reason = reason
     where user_id = p_user_id and status = 'approved';
  end if;

  perform public.write_audit_change(
    'account.' || case when p_status = 'suspended' then 'suspended' else 'reactivated' end,
    'user', p_user_id::text,
    jsonb_build_object('status', u.status),
    jsonb_build_object('status', p_status),
    jsonb_build_object('reason', reason, 'role', u.role));
end;
$$;

-- -----------------------------------------------------------------------------
-- Catalog: categories, regions, locations (cities)
-- -----------------------------------------------------------------------------
-- Rows are never deleted (courses and profiles reference them); they are
-- deactivated. A category or city still used by listed or submitted courses,
-- or a region with active cities, can't be deactivated: maintenance would
-- otherwise send those courses back to draft.

-- Number of listed/submitted courses in a category or location.
create or replace function public.catalog_usage(p_category_id uuid, p_location_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.courses c
   where c.status in ('pending_approval', 'published', 'full')
     and (c.category_id = p_category_id or c.location_id = p_location_id);
$$;

create or replace function public.admin_save_category(
  p_id uuid,
  p_slug text,
  p_name jsonb,
  p_description jsonb,
  p_icon text,
  p_sort_order integer,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  before_row public.categories%rowtype;
  after_row public.categories%rowtype;
  used integer;
begin
  if p_id is null then
    insert into public.categories (slug, name, description, icon, sort_order, is_active)
    values (p_slug, p_name, p_description, p_icon, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning * into after_row;
  else
    select * into before_row from public.categories where id = p_id for update;
    if not found then
      raise exception 'category_not_found' using errcode = 'P0002';
    end if;
    if before_row.is_active and not p_is_active then
      used := public.catalog_usage(p_id, null);
      if used > 0 then
        raise exception 'in_use:%', used using errcode = 'P0001';
      end if;
    end if;
    update public.categories
       set slug = p_slug, name = p_name, description = p_description, icon = p_icon,
           sort_order = coalesce(p_sort_order, 0), is_active = p_is_active
     where id = p_id
    returning * into after_row;
  end if;

  perform public.write_audit_change(
    'category.' || case when p_id is null then 'created' else 'updated' end, 'category', after_row.id::text,
    case when p_id is null then null else to_jsonb(before_row) - 'created_at' - 'updated_at' end,
    to_jsonb(after_row) - 'created_at' - 'updated_at');
  return after_row.id;
exception
  when unique_violation then
    raise exception 'slug_taken' using errcode = 'P0001';
end;
$$;

create or replace function public.admin_save_region(
  p_id uuid,
  p_slug text,
  p_name jsonb,
  p_sort_order integer,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  before_row public.regions%rowtype;
  after_row public.regions%rowtype;
  used integer;
begin
  if p_id is null then
    insert into public.regions (slug, name, sort_order, is_active)
    values (p_slug, p_name, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning * into after_row;
  else
    select * into before_row from public.regions where id = p_id for update;
    if not found then
      raise exception 'region_not_found' using errcode = 'P0002';
    end if;
    if before_row.is_active and not p_is_active then
      select count(*) into used from public.locations l where l.region_id = p_id and l.is_active;
      if used > 0 then
        raise exception 'in_use:%', used using errcode = 'P0001';
      end if;
    end if;
    update public.regions
       set slug = p_slug, name = p_name, sort_order = coalesce(p_sort_order, 0), is_active = p_is_active
     where id = p_id
    returning * into after_row;
  end if;

  perform public.write_audit_change(
    'region.' || case when p_id is null then 'created' else 'updated' end, 'region', after_row.id::text,
    case when p_id is null then null else to_jsonb(before_row) - 'created_at' - 'updated_at' end,
    to_jsonb(after_row) - 'created_at' - 'updated_at');
  return after_row.id;
exception
  when unique_violation then
    raise exception 'slug_taken' using errcode = 'P0001';
end;
$$;

create or replace function public.admin_save_location(
  p_id uuid,
  p_region_id uuid,
  p_slug text,
  p_name jsonb,
  p_latitude numeric,
  p_longitude numeric,
  p_sort_order integer,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  before_row public.locations%rowtype;
  after_row public.locations%rowtype;
  used integer;
begin
  if not exists (select 1 from public.regions r where r.id = p_region_id) then
    raise exception 'region_not_found' using errcode = 'P0002';
  end if;
  if p_is_active and not exists (select 1 from public.regions r where r.id = p_region_id and r.is_active) then
    raise exception 'region_inactive' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.locations (region_id, slug, name, latitude, longitude, sort_order, is_active)
    values (p_region_id, p_slug, p_name, p_latitude, p_longitude, coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning * into after_row;
  else
    select * into before_row from public.locations where id = p_id for update;
    if not found then
      raise exception 'location_not_found' using errcode = 'P0002';
    end if;
    if before_row.is_active and not p_is_active then
      used := public.catalog_usage(null, p_id);
      if used > 0 then
        raise exception 'in_use:%', used using errcode = 'P0001';
      end if;
    end if;
    update public.locations
       set region_id = p_region_id, slug = p_slug, name = p_name, latitude = p_latitude, longitude = p_longitude,
           sort_order = coalesce(p_sort_order, 0), is_active = p_is_active
     where id = p_id
    returning * into after_row;
  end if;

  perform public.write_audit_change(
    'location.' || case when p_id is null then 'created' else 'updated' end, 'location', after_row.id::text,
    case when p_id is null then null else to_jsonb(before_row) - 'created_at' - 'updated_at' end,
    to_jsonb(after_row) - 'created_at' - 'updated_at');
  return after_row.id;
exception
  when unique_violation then
    raise exception 'slug_taken' using errcode = 'P0001';
end;
$$;

-- -----------------------------------------------------------------------------
-- Pricing and settings
-- -----------------------------------------------------------------------------
-- Plan changes apply to future decisions only: existing listings above a
-- lowered limit stay listed (new submissions are refused), and booking
-- commissions keep the rate snapshotted on each booking.
create or replace function public.admin_update_plan(
  p_id uuid,
  p_name jsonb,
  p_description jsonb,
  p_monthly_price_agorot integer,
  p_max_active_courses integer,
  p_sort_order integer,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  before_row public.subscription_plans%rowtype;
  after_row public.subscription_plans%rowtype;
begin
  select * into before_row from public.subscription_plans where id = p_id for update;
  if not found then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if before_row.is_active and not p_is_active
     and not exists (select 1 from public.subscription_plans p where p.is_active and p.id <> p_id) then
    raise exception 'last_active_plan' using errcode = 'P0001';
  end if;
  update public.subscription_plans
     set name = p_name, description = p_description, monthly_price_agorot = p_monthly_price_agorot,
         max_active_courses = p_max_active_courses, sort_order = coalesce(p_sort_order, 0), is_active = p_is_active
   where id = p_id
  returning * into after_row;
  perform public.write_audit_change('plan.updated', 'subscription_plan', p_id::text,
    to_jsonb(before_row) - 'created_at' - 'updated_at', to_jsonb(after_row) - 'created_at' - 'updated_at');
end;
$$;

create or replace function public.admin_update_addon(
  p_id uuid,
  p_name jsonb,
  p_description jsonb,
  p_monthly_price_agorot integer,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  before_row public.subscription_addons%rowtype;
  after_row public.subscription_addons%rowtype;
begin
  select * into before_row from public.subscription_addons where id = p_id for update;
  if not found then
    raise exception 'addon_not_found' using errcode = 'P0002';
  end if;
  update public.subscription_addons
     set name = p_name, description = p_description, monthly_price_agorot = p_monthly_price_agorot,
         is_active = p_is_active
   where id = p_id
  returning * into after_row;
  perform public.write_audit_change('addon.updated', 'subscription_addon', p_id::text,
    to_jsonb(before_row) - 'created_at' - 'updated_at', to_jsonb(after_row) - 'created_at' - 'updated_at');
end;
$$;

-- Values are validated by the application (src/config/platform-settings.ts);
-- the database additionally refuses a value of a different JSON type.
create or replace function public.admin_update_setting(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  old_value jsonb;
begin
  select value into old_value from public.platform_settings where key = p_key for update;
  if not found then
    raise exception 'setting_not_found' using errcode = 'P0002';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> jsonb_typeof(old_value) then
    raise exception 'invalid_setting_value' using errcode = 'P0001';
  end if;
  if p_value = old_value then
    return;
  end if;
  update public.platform_settings set value = p_value, updated_by = me where key = p_key;
  perform public.write_audit_change('settings.updated', 'platform_setting', p_key,
    jsonb_build_object('value', old_value), jsonb_build_object('value', p_value));
end;
$$;

-- -----------------------------------------------------------------------------
-- Finance: payouts, payments from instructors, refunds needing attention
-- -----------------------------------------------------------------------------

-- A settlement records a payout the platform made outside the system (bank
-- transfer). Its breakdown covers the ledger entries since the previous payout;
-- adjustments_agorot holds everything else that makes up the balance (amounts
-- carried over, payments received from the instructor, reversed commissions
-- exceeding new ones in the period).
alter table public.instructor_settlements
  add column adjustments_agorot integer not null default 0;
alter table public.instructor_settlements drop constraint instructor_settlements_net;
alter table public.instructor_settlements add constraint instructor_settlements_net check (
  net_payout_agorot = gross_collected_agorot - commission_agorot - refunds_agorot + adjustments_agorot
);

-- Current balance: what the platform owes the instructor (negative: what the
-- instructor owes the platform, e.g. commission on cash bookings).
create or replace function public.instructor_ledger_balance(p_instructor_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount_agorot), 0)::int from public.financial_ledger_entries where instructor_id = p_instructor_id;
$$;

create or replace function public.admin_record_payout(p_instructor_id uuid, p_reference text, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  balance integer;
  since timestamptz;
  gross integer;
  commission integer;
  refunds integer;
  first_day date;
  settlement uuid;
begin
  perform 1 from public.instructor_profiles where user_id = p_instructor_id for update;
  if not found then
    raise exception 'instructor_not_found' using errcode = 'P0002';
  end if;
  if p_reference is null or char_length(btrim(p_reference)) = 0 then
    raise exception 'reference_required' using errcode = 'P0001';
  end if;
  balance := public.instructor_ledger_balance(p_instructor_id);
  if balance <= 0 then
    raise exception 'nothing_to_pay' using errcode = 'P0001';
  end if;

  select max(paid_at) into since from public.instructor_settlements
   where instructor_id = p_instructor_id and status = 'paid';

  select coalesce(sum(amount_agorot) filter (where entry_type = 'online_payment'), 0),
         coalesce(-sum(amount_agorot) filter (where entry_type in ('commission', 'commission_reversal')), 0),
         coalesce(-sum(amount_agorot) filter (where entry_type = 'refund'), 0),
         (min(created_at) at time zone 'Asia/Jerusalem')::date
    into gross, commission, refunds, first_day
    from public.financial_ledger_entries
   where instructor_id = p_instructor_id and (since is null or created_at > since);
  commission := greatest(commission, 0);

  insert into public.instructor_settlements (
    instructor_id, period_start, period_end, gross_collected_agorot, commission_agorot, refunds_agorot,
    adjustments_agorot, net_payout_agorot, status, payout_reference, notes, created_by, paid_at
  ) values (
    p_instructor_id,
    least(coalesce((since at time zone 'Asia/Jerusalem')::date, first_day, public.today_il()), public.today_il()),
    public.today_il(),
    gross, commission, refunds, balance - (gross - commission - refunds), balance,
    'paid', left(btrim(p_reference), 200), left(p_notes, 1000), me, now()
  ) returning id into settlement;

  insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, settlement_id, description, created_by)
  values (p_instructor_id, 'settlement_payout', -balance, settlement, 'payout', me);

  perform public.write_audit_change('settlement.paid', 'settlement', settlement::text, null,
    jsonb_build_object('amount_agorot', balance, 'reference', btrim(p_reference)),
    jsonb_build_object('instructor_id', p_instructor_id));
  return settlement;
end;
$$;

-- The instructor paid what they owed the platform (e.g. commission on cash
-- bookings), outside the system. At most the amount owed.
create or replace function public.admin_record_instructor_payment(
  p_instructor_id uuid,
  p_amount_agorot integer,
  p_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  owed integer;
begin
  perform 1 from public.instructor_profiles where user_id = p_instructor_id for update;
  if not found then
    raise exception 'instructor_not_found' using errcode = 'P0002';
  end if;
  if p_reference is null or char_length(btrim(p_reference)) = 0 then
    raise exception 'reference_required' using errcode = 'P0001';
  end if;
  owed := greatest(-public.instructor_ledger_balance(p_instructor_id), 0);
  if p_amount_agorot is null or p_amount_agorot <= 0 or p_amount_agorot > owed then
    raise exception 'invalid_amount:%', owed using errcode = 'P0001';
  end if;

  insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, description, created_by)
  values (p_instructor_id, 'adjustment', p_amount_agorot, left('instructor_payment: ' || btrim(p_reference), 300), me);

  perform public.write_audit_change('ledger.instructor_payment', 'instructor', p_instructor_id::text, null,
    jsonb_build_object('amount_agorot', p_amount_agorot, 'reference', btrim(p_reference)));
end;
$$;

-- A failed refund goes back to 'processing'; the application then asks the
-- provider again (system scope).
create or replace function public.admin_retry_refund(p_refund_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  r public.refunds%rowtype;
begin
  select * into r from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'refund_not_found' using errcode = 'P0002';
  end if;
  if r.status <> 'failed' then
    raise exception 'invalid_transition:%', r.status using errcode = 'P0001';
  end if;
  update public.refunds set status = 'processing', failure_reason = null, processed_at = null where id = r.id;
  perform public.write_audit_change('refund.retried', 'refund', r.id::text,
    jsonb_build_object('status', r.status, 'failure_reason', r.failure_reason),
    jsonb_build_object('status', 'processing'));
end;
$$;

-- The money was returned outside the system (e.g. bank transfer): the refund is
-- recorded as succeeded with the administrator's reference.
create or replace function public.admin_complete_refund_manually(p_refund_id uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  r public.refunds%rowtype;
begin
  select * into r from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'refund_not_found' using errcode = 'P0002';
  end if;
  if r.status not in ('failed', 'processing') then
    raise exception 'invalid_transition:%', r.status using errcode = 'P0001';
  end if;
  if p_reference is null or char_length(btrim(p_reference)) = 0 then
    raise exception 'reference_required' using errcode = 'P0001';
  end if;
  if r.status = 'failed' then
    update public.refunds set status = 'processing' where id = r.id;
  end if;
  perform public.complete_refund(r.id, true, left('manual:' || btrim(p_reference), 200), null);
  perform public.write_audit_change('refund.completed_manually', 'refund', r.id::text,
    jsonb_build_object('status', r.status), jsonb_build_object('status', 'succeeded'),
    jsonb_build_object('reference', btrim(p_reference), 'booking_id', r.booking_id, 'amount_agorot', r.amount_agorot));
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
revoke execute on function
  public.assert_admin(),
  public.write_audit_change(text, text, text, jsonb, jsonb, jsonb),
  public.require_reason(text),
  public.catalog_usage(uuid, uuid),
  public.instructor_ledger_balance(uuid),
  public.admin_set_instructor_status(uuid, public.instructor_status, text),
  public.admin_moderate_course(uuid, text, text),
  public.admin_set_account_status(uuid, public.account_status, text),
  public.admin_save_category(uuid, text, jsonb, jsonb, text, integer, boolean),
  public.admin_save_region(uuid, text, jsonb, integer, boolean),
  public.admin_save_location(uuid, uuid, text, jsonb, numeric, numeric, integer, boolean),
  public.admin_update_plan(uuid, jsonb, jsonb, integer, integer, integer, boolean),
  public.admin_update_addon(uuid, jsonb, jsonb, integer, boolean),
  public.admin_update_setting(text, jsonb),
  public.admin_record_payout(uuid, text, text),
  public.admin_record_instructor_payment(uuid, integer, text),
  public.admin_retry_refund(uuid),
  public.admin_complete_refund_manually(uuid, text)
  from public, anon, authenticated;

-- Callable by any signed-in user; each one refuses non-administrators itself.
grant execute on function
  public.admin_set_instructor_status(uuid, public.instructor_status, text),
  public.admin_moderate_course(uuid, text, text),
  public.admin_set_account_status(uuid, public.account_status, text),
  public.admin_save_category(uuid, text, jsonb, jsonb, text, integer, boolean),
  public.admin_save_region(uuid, text, jsonb, integer, boolean),
  public.admin_save_location(uuid, uuid, text, jsonb, numeric, numeric, integer, boolean),
  public.admin_update_plan(uuid, jsonb, jsonb, integer, integer, integer, boolean),
  public.admin_update_addon(uuid, jsonb, jsonb, integer, boolean),
  public.admin_update_setting(text, jsonb),
  public.admin_record_payout(uuid, text, text),
  public.admin_record_instructor_payment(uuid, integer, text),
  public.admin_retry_refund(uuid),
  public.admin_complete_refund_manually(uuid, text)
  to authenticated;
