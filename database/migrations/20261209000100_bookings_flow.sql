-- =============================================================================
-- Migration: bookings & payments flow (Stage 5)
-- Owner   : features/bookings, features/payments, features/commissions
--
-- Every write to bookings, payments, commissions, refunds and the ledger goes
-- through the SECURITY DEFINER functions below (the tables have no write
-- policies), so the business rules hold whatever the calling code does:
--
-- 1. Seats: reserved_seats follows the bookings themselves (trigger); the
--    capacity CHECK on courses makes overbooking impossible under concurrency.
-- 2. create_booking(): parent + own child, bookable course (listed, booking on,
--    booking add-on active, free seat), allowed payment option, child's age,
--    one active booking per child, price/commission snapshot, idempotency.
-- 3. Online payments: start_online_payment() opens a pending transaction for
--    the provider; apply_payment_result() (system only — called after the
--    provider's signed notification is verified) records the outcome,
--    confirms the booking and earns the commission.
-- 4. Unpaid online bookings hold a seat for bookings.payment_hold_minutes;
--    expired holds are released lazily and by run_maintenance().
-- 5. Instructor decisions: confirm (cash), reject, cancel with an optional
--    refund amount, record cash / balance received.
-- 6. Commission: created with the booking (pending), earned on confirmation,
--    reversed when a booking is rejected/canceled (setting-controlled for
--    already-earned commissions). Every money movement is in the ledger.
-- Errors use SQLSTATE P0001 (business rule) / P0002 (not found) and stable
-- codes mapped to Arabic messages in src/features/bookings/services.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Settings
-- -----------------------------------------------------------------------------
insert into public.platform_settings (key, value, description, is_public) values
  ('bookings.payment_hold_minutes', '30',
   'Minutes a seat is held for an online booking that has not been paid yet.', true),
  ('billing.reverse_commission_on_cancel', 'true',
   'Whether the commission of a confirmed booking is reversed when the booking is canceled.', false)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- System cancellations (expired payment hold, course ended) have no user role.
-- -----------------------------------------------------------------------------
alter table public.bookings drop constraint bookings_cancellation_fields;
alter table public.bookings add constraint bookings_cancellation_fields check (
  status <> 'canceled'
  or (canceled_at is not null
      and (canceled_by_role is not null or cancel_reason in ('payment_expired', 'course_ended')))
);

create index if not exists bookings_pending_holds_idx on public.bookings (course_id, created_at)
  where status = 'pending' and payment_option <> 'cash';

-- -----------------------------------------------------------------------------
-- Seats follow the bookings (pending + confirmed hold a seat).
-- -----------------------------------------------------------------------------
create or replace function public.bookings_sync_reserved_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  was_active boolean := tg_op = 'UPDATE' and old.status in ('pending', 'confirmed');
  is_active boolean := new.status in ('pending', 'confirmed');
begin
  if is_active and not was_active then
    update public.courses set reserved_seats = reserved_seats + 1 where id = new.course_id;
  elsif was_active and not is_active then
    update public.courses set reserved_seats = greatest(reserved_seats - 1, 0) where id = new.course_id;
  end if;
  return null;
end;
$$;

drop trigger if exists bookings_sync_reserved_seats on public.bookings;
create trigger bookings_sync_reserved_seats after insert or update of status on public.bookings
  for each row execute function public.bookings_sync_reserved_seats();

-- -----------------------------------------------------------------------------
-- Internal helpers (not callable through the API)
-- -----------------------------------------------------------------------------

-- Whether the instructor's running trial/subscription has the booking add-on.
create or replace function public.instructor_has_booking_addon(p_instructor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.instructor_subscriptions s
    join public.instructor_subscription_addons x on x.subscription_id = s.id and x.status = 'active'
    join public.subscription_addons a on a.id = x.addon_id and a.code = 'booking_payments'
    where s.instructor_id = p_instructor_id
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
      )
  );
$$;

create or replace function public.write_audit_log(
  p_action text, p_entity_type text, p_entity_id text, p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
  values (auth.uid(), public.current_user_role(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- Earns the booking's pending commission and records it in the ledger.
create or replace function public.earn_booking_commission(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.commissions%rowtype;
begin
  update public.commissions set status = 'earned', earned_at = now()
   where booking_id = p_booking_id and status = 'pending'
  returning * into c;
  if found and c.amount_agorot > 0 then
    insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, commission_id, description)
    values (c.instructor_id, 'commission', -c.amount_agorot, p_booking_id, c.id, 'commission');
  end if;
end;
$$;

-- Reverses the commission of a booking that was rejected/canceled. A pending
-- commission (never earned) is always reversed; an earned one only while the
-- billing.reverse_commission_on_cancel setting is on.
create or replace function public.reverse_booking_commission(p_booking_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.commissions%rowtype;
begin
  select * into c from public.commissions where booking_id = p_booking_id for update;
  if not found or c.status not in ('pending', 'earned') then
    return;
  end if;
  if c.status = 'earned' and not public.setting_bool('billing.reverse_commission_on_cancel', true) then
    return;
  end if;
  update public.commissions set status = 'reversed', reversed_at = now(), reason = p_reason where id = c.id;
  if c.status = 'earned' and c.amount_agorot > 0 then
    insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, commission_id, description)
    values (c.instructor_id, 'commission_reversal', c.amount_agorot, p_booking_id, c.id, p_reason);
  end if;
end;
$$;

-- Cancels the still-pending payment attempts of a booking.
create or replace function public.cancel_pending_payments(p_booking_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.payments set status = 'canceled'
   where booking_id = p_booking_id and status = 'pending';
$$;

-- Releases the seats of online bookings whose payment hold expired.
-- Safe to call by anyone: it only cancels bookings that can no longer be paid.
create or replace function public.release_expired_booking_holds(p_course_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  hold_minutes integer := greatest(public.setting_int('bookings.payment_hold_minutes', 30), 1);
  released uuid[];
  booking uuid;
begin
  with expired as (
    update public.bookings b
       set status = 'canceled', canceled_at = now(), canceled_by_role = null, cancel_reason = 'payment_expired'
     where b.status = 'pending'
       and b.payment_option <> 'cash'
       and b.payment_status in ('unpaid', 'pending')
       and b.created_at < now() - make_interval(mins => hold_minutes)
       and (p_course_id is null or b.course_id = p_course_id)
    returning b.id
  )
  select coalesce(array_agg(id), '{}') into released from expired;

  foreach booking in array released loop
    perform public.cancel_pending_payments(booking);
    perform public.reverse_booking_commission(booking, 'payment_expired');
  end loop;
  return cardinality(released);
end;
$$;

-- -----------------------------------------------------------------------------
-- Availability (shown on the course page, enforced by create_booking)
-- -----------------------------------------------------------------------------
create or replace function public.course_booking_options(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses%rowtype;
  listed boolean;
  reason text;
  options text[] := '{}';
begin
  perform public.release_expired_booking_holds(p_course_id);

  select * into c from public.courses where id = p_course_id;
  select exists (select 1 from public.public_course_listings l where l.id = p_course_id) into listed;

  if c.id is null or not listed then
    reason := 'not_listed';
  elsif not c.booking_enabled then
    reason := 'disabled';
  elsif not public.instructor_has_booking_addon(c.instructor_id) then
    reason := 'addon_inactive';
  elsif c.reserved_seats >= c.capacity then
    reason := 'full';
  end if;

  if reason is null then
    options := array['full_online'];
    if c.deposit_agorot is not null and c.deposit_agorot < c.price_agorot then
      options := array_append(options, 'deposit_online');
    end if;
    if c.allow_cash_payment then
      options := array_append(options, 'cash');
    end if;
  end if;

  return jsonb_build_object(
    'available', reason is null,
    'reason', reason,
    'options', to_jsonb(options),
    'price_agorot', c.price_agorot,
    'deposit_agorot', case when c.deposit_agorot < c.price_agorot then c.deposit_agorot end,
    'seats_left', greatest(coalesce(c.capacity, 0) - c.reserved_seats, 0),
    'hold_minutes', public.setting_int('bookings.payment_hold_minutes', 30),
    'commission_rate_bps', public.setting_int('billing.commission_rate_bps', 1000)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Booking
-- -----------------------------------------------------------------------------
create or replace function public.create_booking(
  p_course_id uuid,
  p_child_id uuid,
  p_option public.payment_option,
  p_notes text,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  existing public.bookings%rowtype;
  ch public.children%rowtype;
  c public.courses%rowtype;
  avail jsonb;
  child_age integer;
  rate integer;
  commission integer;
  online integer;
  deposit integer;
  booking uuid;
  violated text;
begin
  if me is null or public.current_user_role() is distinct from 'parent' then
    raise exception 'parent_required' using errcode = 'P0001';
  end if;

  if p_idempotency_key is not null then
    select * into existing from public.bookings where idempotency_key = p_idempotency_key;
    if found then
      if existing.parent_id <> me then
        raise exception 'idempotency_conflict' using errcode = 'P0001';
      end if;
      return existing.id;
    end if;
  end if;

  if not exists (select 1 from public.users u where u.id = me and u.phone is not null) then
    raise exception 'phone_required' using errcode = 'P0001';
  end if;

  select * into ch from public.children where id = p_child_id and parent_id = me;
  if not found then
    raise exception 'child_not_found' using errcode = 'P0002';
  end if;

  -- Serialises bookings of the same course (seat counting).
  select * into c from public.courses where id = p_course_id for update;
  if not found then
    raise exception 'booking_unavailable:not_listed' using errcode = 'P0001';
  end if;

  avail := public.course_booking_options(p_course_id);
  if not (avail ->> 'available')::boolean then
    raise exception 'booking_unavailable:%', avail ->> 'reason' using errcode = 'P0001';
  end if;
  if not (avail -> 'options') ? p_option::text then
    raise exception 'payment_option_unavailable' using errcode = 'P0001';
  end if;
  select * into c from public.courses where id = p_course_id;

  child_age := extract(year from age(greatest(c.start_date, public.today_il()), ch.birth_date))::integer;
  if child_age < c.min_age or child_age > c.max_age then
    raise exception 'child_age_mismatch' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.bookings b
    where b.course_id = c.id and b.child_id = ch.id and b.status in ('pending', 'confirmed')
  ) then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;

  rate := public.setting_int('billing.commission_rate_bps', 1000);
  commission := round(c.price_agorot::numeric * rate / 10000)::integer;
  deposit := case when p_option = 'deposit_online' then c.deposit_agorot end;
  online := case p_option when 'full_online' then c.price_agorot when 'deposit_online' then deposit else 0 end;

  begin
    insert into public.bookings (
      course_id, parent_id, child_id, payment_option, course_price_agorot, commission_rate_bps,
      commission_agorot, deposit_agorot, amount_online_agorot, amount_offline_agorot, parent_notes, idempotency_key
    ) values (
      c.id, me, ch.id, p_option, c.price_agorot, rate, commission, deposit, online, c.price_agorot - online,
      nullif(btrim(p_notes), ''), p_idempotency_key
    )
    returning id into booking;
  exception
    when unique_violation then
      get stacked diagnostics violated = constraint_name;
      if violated = 'bookings_one_active_per_child' then
        raise exception 'already_booked' using errcode = 'P0001';
      end if;
      select b.id into booking from public.bookings b where b.idempotency_key = p_idempotency_key and b.parent_id = me;
      if booking is null then
        raise exception 'idempotency_conflict' using errcode = 'P0001';
      end if;
      return booking;
    when check_violation then
      get stacked diagnostics violated = constraint_name;
      if violated = 'courses_capacity_not_exceeded' then
        raise exception 'booking_unavailable:full' using errcode = 'P0001';
      end if;
      raise;
  end;

  insert into public.commissions (booking_id, instructor_id, base_amount_agorot, rate_bps, amount_agorot)
  values (booking, c.instructor_id, c.price_agorot, rate, commission);

  return booking;
end;
$$;

-- -----------------------------------------------------------------------------
-- Online payments
-- -----------------------------------------------------------------------------

-- Opens a payment attempt for the parent's unpaid online booking.
create or replace function public.start_online_payment(
  p_booking_id uuid,
  p_method public.payment_method,
  p_provider text
)
returns table (payment_id uuid, amount_agorot integer, kind public.payment_kind)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  b public.bookings%rowtype;
  k public.payment_kind;
  payment uuid;
begin
  select * into b from public.bookings where id = p_booking_id and parent_id = me;
  if me is null or not found then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  if p_method = 'cash' or p_provider = 'cash' then
    raise exception 'payment_option_unavailable' using errcode = 'P0001';
  end if;

  perform public.release_expired_booking_holds(b.course_id);
  select * into b from public.bookings where id = p_booking_id for update;

  if b.status = 'canceled' and b.cancel_reason = 'payment_expired' then
    raise exception 'payment_hold_expired' using errcode = 'P0001';
  end if;
  if b.status <> 'pending' or b.payment_option = 'cash' or b.payment_status not in ('unpaid', 'pending') then
    raise exception 'payment_not_needed' using errcode = 'P0001';
  end if;

  perform public.cancel_pending_payments(b.id);
  k := case when b.payment_option = 'deposit_online' then 'deposit' else 'full' end;

  insert into public.payments (booking_id, kind, method, provider, amount_agorot)
  values (b.id, k, p_method, p_provider, b.amount_online_agorot)
  returning id into payment;

  update public.bookings set payment_status = 'pending' where id = b.id;

  return query select payment, b.amount_online_agorot, k;
end;
$$;

-- Stores the provider's reference of a payment attempt the parent started.
create or replace function public.attach_payment_reference(p_payment_id uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payments p
     set provider_reference = p_reference
    from public.bookings b
   where p.id = p_payment_id and b.id = p.booking_id and b.parent_id = auth.uid()
     and p.status = 'pending' and p.provider_reference is null;
  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Records the provider's verdict on a payment (SYSTEM ONLY: called after the
-- provider's notification signature was verified). Idempotent.
-- Returns {payment_id, booking_id, outcome}: confirmed | failed | refund_required | already_processed.
create or replace function public.apply_payment_result(
  p_provider text,
  p_reference text,
  p_succeeded boolean,
  p_failure_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments%rowtype;
  b public.bookings%rowtype;
  outcome text;
begin
  select * into p from public.payments where provider = p_provider and provider_reference = p_reference for update;
  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;
  select * into b from public.bookings where id = p.booking_id for update;

  if p.status in ('succeeded', 'failed') or (p.status = 'canceled' and not p_succeeded) then
    return jsonb_build_object('payment_id', p.id, 'booking_id', b.id, 'outcome', 'already_processed');
  end if;

  if not p_succeeded then
    update public.payments set status = 'failed', failed_at = now(), failure_reason = left(p_failure_reason, 500)
     where id = p.id;
    if b.payment_status = 'pending'
       and not exists (select 1 from public.payments x where x.booking_id = b.id and x.status = 'pending') then
      update public.bookings set payment_status = 'unpaid' where id = b.id;
    end if;
    return jsonb_build_object('payment_id', p.id, 'booking_id', b.id, 'outcome', 'failed');
  end if;

  update public.payments set status = 'succeeded', succeeded_at = now(), failure_reason = null where id = p.id;
  insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, payment_id, description)
  values (b.instructor_id, 'online_payment', p.amount_agorot, b.id, p.id, p.kind::text);

  if p.status = 'pending' and b.status = 'pending' and b.payment_status in ('unpaid', 'pending') then
    update public.bookings
       set payment_status = case when p.kind = 'deposit' then 'deposit_paid'::public.booking_payment_status
                                 else 'paid'::public.booking_payment_status end,
           status = 'confirmed',
           confirmed_at = now()
     where id = b.id;
    perform public.earn_booking_commission(b.id);
    outcome := 'confirmed';
  else
    -- Paid after the hold expired, after a cancellation, or twice: give it back.
    outcome := 'refund_required';
  end if;

  return jsonb_build_object('payment_id', p.id, 'booking_id', b.id, 'outcome', outcome);
end;
$$;

-- -----------------------------------------------------------------------------
-- Refunds
-- -----------------------------------------------------------------------------

-- What can still be refunded on the booking's online payment.
create or replace function public.payment_refundable_agorot(p_payment_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    p.amount_agorot - coalesce((
      select sum(r.amount_agorot) from public.refunds r
      where r.payment_id = p.id and r.status not in ('rejected', 'failed')
    ), 0),
    0
  )::integer
  from public.payments p
  where p.id = p_payment_id and p.status = 'succeeded' and p.provider <> 'cash';
$$;

-- Opens a refund (status processing) for the payment provider to execute.
create or replace function public.open_refund(p_payment_id uuid, p_amount integer, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments%rowtype;
  refund uuid;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if p_amount is null or p_amount <= 0 or p_amount > coalesce(public.payment_refundable_agorot(p.id), 0) then
    raise exception 'invalid_refund_amount:%', coalesce(public.payment_refundable_agorot(p.id), 0) using errcode = 'P0001';
  end if;
  insert into public.refunds (payment_id, booking_id, amount_agorot, reason, status, requested_by, approved_by)
  values (p.id, p.booking_id, p_amount, left(p_reason, 1000), 'processing', auth.uid(), auth.uid())
  returning id into refund;
  perform public.write_audit_log('refund.opened', 'refund', refund::text,
    jsonb_build_object('booking_id', p.booking_id, 'payment_id', p.id, 'amount_agorot', p_amount));
  return refund;
end;
$$;

-- SYSTEM ONLY: full refund of a payment that arrived for a booking that no
-- longer needs it (see apply_payment_result → refund_required).
create or replace function public.open_system_refund(p_payment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  remaining integer := coalesce(public.payment_refundable_agorot(p_payment_id), 0);
begin
  if remaining <= 0 then
    return null;
  end if;
  return public.open_refund(p_payment_id, remaining, 'payment_not_needed');
end;
$$;

-- SYSTEM ONLY: records the provider's verdict on a refund.
create or replace function public.complete_refund(
  p_refund_id uuid,
  p_succeeded boolean,
  p_reference text,
  p_failure_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.refunds%rowtype;
  b public.bookings%rowtype;
  paid integer;
  refunded integer;
begin
  select * into r from public.refunds where id = p_refund_id for update;
  if not found then
    raise exception 'refund_not_found' using errcode = 'P0002';
  end if;
  if r.status <> 'processing' then
    return;
  end if;

  if not p_succeeded then
    update public.refunds set status = 'failed', failure_reason = left(p_failure_reason, 500), processed_at = now()
     where id = r.id;
    return;
  end if;

  update public.refunds set status = 'succeeded', provider_reference = p_reference, processed_at = now()
   where id = r.id;
  select * into b from public.bookings where id = r.booking_id for update;
  insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, payment_id, refund_id, description)
  values (b.instructor_id, 'refund', -r.amount_agorot, b.id, r.payment_id, r.id, 'refund');

  if b.status in ('canceled', 'rejected') then
    select coalesce(sum(p.amount_agorot), 0) into paid
      from public.payments p where p.booking_id = b.id and p.status = 'succeeded' and p.provider <> 'cash';
    select coalesce(sum(x.amount_agorot), 0) into refunded
      from public.refunds x where x.booking_id = b.id and x.status = 'succeeded';
    update public.bookings
       set payment_status = case when refunded >= paid then 'refunded'::public.booking_payment_status
                                 else 'partially_refunded'::public.booking_payment_status end
     where id = b.id;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Instructor (and administrator) decisions
-- -----------------------------------------------------------------------------

-- Locks a booking the caller manages (owning instructor or admin).
create or replace function public.lock_managed_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or auth.uid() is null
     or (b.instructor_id <> auth.uid() and not public.is_admin()) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  return b;
end;
$$;

-- Confirms a pending cash booking (online bookings confirm when paid).
create or replace function public.confirm_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings%rowtype := public.lock_managed_booking(p_booking_id);
begin
  if b.status <> 'pending' or b.payment_option <> 'cash' then
    raise exception 'invalid_booking_transition:%', b.status using errcode = 'P0001';
  end if;
  update public.bookings set status = 'confirmed', confirmed_at = now() where id = b.id;
  perform public.earn_booking_commission(b.id);
end;
$$;

-- Declines a pending booking (nothing has been paid yet).
create or replace function public.reject_booking(p_booking_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings%rowtype := public.lock_managed_booking(p_booking_id);
begin
  if b.status <> 'pending' or b.payment_status not in ('unpaid', 'pending') then
    raise exception 'invalid_booking_transition:%', b.status using errcode = 'P0001';
  end if;
  update public.bookings
     set status = 'rejected', rejected_at = now(), cancel_reason = nullif(left(btrim(p_reason), 1000), '')
   where id = b.id;
  perform public.cancel_pending_payments(b.id);
  perform public.reverse_booking_commission(b.id, 'booking_rejected');
  perform public.write_audit_log('booking.rejected', 'booking', b.id::text, '{}'::jsonb);
end;
$$;

-- Cancels a booking. Parents may cancel their own PENDING bookings; the
-- instructor/admin may also cancel confirmed ones and choose how much of the
-- online payment to refund (null = everything refundable, 0 = nothing).
-- Returns the refund to execute with the payment provider, if any.
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text, p_refund_agorot integer default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  caller_role public.user_role := public.current_user_role();
  b public.bookings%rowtype;
  paid_payment uuid;
  refundable integer := 0;
  amount integer;
  refund uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or me is null
     or not (b.parent_id = me or b.instructor_id = me or public.is_admin()) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;

  if b.parent_id = me and caller_role = 'parent' then
    if b.status <> 'pending' or b.payment_status not in ('unpaid', 'pending') then
      raise exception 'invalid_booking_transition:%', b.status using errcode = 'P0001';
    end if;
    if p_refund_agorot is not null and p_refund_agorot <> 0 then
      raise exception 'invalid_refund_amount:0' using errcode = 'P0001';
    end if;
  elsif b.status not in ('pending', 'confirmed') then
    raise exception 'invalid_booking_transition:%', b.status using errcode = 'P0001';
  end if;

  select p.id into paid_payment from public.payments p
   where p.booking_id = b.id and p.status = 'succeeded' and p.provider <> 'cash'
   order by p.succeeded_at desc limit 1;
  if paid_payment is not null then
    refundable := coalesce(public.payment_refundable_agorot(paid_payment), 0);
  end if;
  amount := coalesce(p_refund_agorot, refundable);
  if amount < 0 or amount > refundable then
    raise exception 'invalid_refund_amount:%', refundable using errcode = 'P0001';
  end if;

  update public.bookings
     set status = 'canceled', canceled_at = now(), canceled_by_role = caller_role,
         cancel_reason = nullif(left(btrim(p_reason), 1000), '')
   where id = b.id;
  perform public.cancel_pending_payments(b.id);
  perform public.reverse_booking_commission(b.id, 'booking_canceled');

  -- amount = 0 cancels without a refund: the payment stays with the instructor.
  if amount > 0 then
    refund := public.open_refund(paid_payment, amount, p_reason);
  end if;

  perform public.write_audit_log('booking.canceled', 'booking', b.id::text,
    jsonb_build_object('previous_status', b.status, 'refund_agorot', amount));
  return refund;
end;
$$;

-- Records money the instructor received directly: the full price of a cash
-- booking (confirming it if needed) or the balance after an online deposit.
create or replace function public.record_offline_payment(p_booking_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings%rowtype := public.lock_managed_booking(p_booking_id);
  k public.payment_kind;
  payment uuid;
begin
  if b.status not in ('pending', 'confirmed') then
    raise exception 'invalid_booking_transition:%', b.status using errcode = 'P0001';
  end if;
  if b.payment_option = 'cash' and b.payment_status = 'unpaid' then
    k := 'full';
  elsif b.payment_option = 'deposit_online' and b.payment_status = 'deposit_paid' then
    k := 'balance';
  else
    raise exception 'payment_not_needed' using errcode = 'P0001';
  end if;

  insert into public.payments (booking_id, kind, method, provider, amount_agorot, status, succeeded_at, confirmed_by)
  values (b.id, k, 'cash', 'cash', b.amount_offline_agorot, 'succeeded', now(), auth.uid())
  returning id into payment;

  update public.bookings set payment_status = 'paid' where id = b.id;
  if b.status = 'pending' then
    update public.bookings set status = 'confirmed', confirmed_at = now() where id = b.id;
    perform public.earn_booking_commission(b.id);
  end if;
  perform public.write_audit_log('payment.offline_recorded', 'payment', payment::text,
    jsonb_build_object('booking_id', b.id, 'amount_agorot', b.amount_offline_agorot, 'kind', k));
  return payment;
end;
$$;

-- -----------------------------------------------------------------------------
-- Scheduled maintenance: + payment holds and booking completion
-- -----------------------------------------------------------------------------
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  holds_released integer;
  bookings_completed integer;
  bookings_unconfirmed integer := 0;
  booking uuid;
  ended_completed integer;
  ended_expired integer;
  reverted integer;
  trials_ended integer;
  periods_ended integer;
begin
  -- 0. Online bookings whose payment hold expired.
  holds_released := public.release_expired_booking_holds(null);

  -- 0b. Bookings of courses that ended: confirmed → completed; still-pending
  --     (never confirmed) → canceled by the system.
  update public.bookings b
     set status = 'completed', completed_at = now()
    from public.courses c
   where c.id = b.course_id and b.status = 'confirmed' and c.end_date < public.today_il();
  get diagnostics bookings_completed = row_count;

  for booking in
    select b.id from public.bookings b join public.courses c on c.id = b.course_id
     where b.status = 'pending' and c.end_date < public.today_il()
  loop
    update public.bookings
       set status = 'canceled', canceled_at = now(), canceled_by_role = null, cancel_reason = 'course_ended'
     where id = booking;
    perform public.cancel_pending_payments(booking);
    perform public.reverse_booking_commission(booking, 'course_ended');
    bookings_unconfirmed := bookings_unconfirmed + 1;
  end loop;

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
  --    for payment (past_due).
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
    'booking_holds_released', holds_released,
    'bookings_completed', bookings_completed,
    'bookings_canceled_unconfirmed', bookings_unconfirmed,
    'courses_completed', ended_completed,
    'courses_expired', ended_expired,
    'courses_reverted_to_draft', reverted,
    'trials_ended', trials_ended,
    'subscriptions_canceled', periods_ended
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
revoke execute on function
  public.bookings_sync_reserved_seats(),
  public.instructor_has_booking_addon(uuid),
  public.write_audit_log(text, text, text, jsonb),
  public.earn_booking_commission(uuid),
  public.reverse_booking_commission(uuid, text),
  public.cancel_pending_payments(uuid),
  public.release_expired_booking_holds(uuid),
  public.course_booking_options(uuid),
  public.create_booking(uuid, uuid, public.payment_option, text, text),
  public.start_online_payment(uuid, public.payment_method, text),
  public.attach_payment_reference(uuid, text),
  public.apply_payment_result(text, text, boolean, text),
  public.payment_refundable_agorot(uuid),
  public.open_refund(uuid, integer, text),
  public.open_system_refund(uuid),
  public.complete_refund(uuid, boolean, text, text),
  public.lock_managed_booking(uuid),
  public.confirm_booking(uuid),
  public.reject_booking(uuid, text),
  public.cancel_booking(uuid, text, integer),
  public.record_offline_payment(uuid),
  public.run_maintenance()
  from public, anon, authenticated;

grant execute on function public.course_booking_options(uuid) to anon, authenticated;
grant execute on function public.instructor_has_booking_addon(uuid) to authenticated;
grant execute on function
  public.create_booking(uuid, uuid, public.payment_option, text, text),
  public.start_online_payment(uuid, public.payment_method, text),
  public.attach_payment_reference(uuid, text),
  public.confirm_booking(uuid),
  public.reject_booking(uuid, text),
  public.cancel_booking(uuid, text, integer),
  public.record_offline_payment(uuid)
  to authenticated;
