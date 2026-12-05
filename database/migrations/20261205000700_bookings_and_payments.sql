-- =============================================================================
-- Migration: bookings, payments, commissions, refunds, settlements, ledger
-- Owner   : features/bookings, features/payments, features/commissions
-- Principles:
--   * Booking status and payment status are separate columns.
--   * Every booking snapshots the price, commission rate and commission amount
--     in force at booking time; later price changes never alter it.
--   * The commission is calculated on the FULL course price, even when only a
--     deposit (or nothing) is paid through the platform.
--   * financial_ledger_entries is an append-only audit trail; instructor
--     balances are derived from it, never stored as a mutable number.
-- =============================================================================

create table public.bookings (
  id                     uuid primary key default gen_random_uuid(),
  course_id              uuid not null references public.courses (id) on delete restrict,
  parent_id              uuid not null references public.parent_profiles (user_id) on delete restrict,
  child_id               uuid not null references public.children (id) on delete restrict,
  -- Denormalised from the course (set by trigger) for access control and reporting.
  instructor_id          uuid not null references public.instructor_profiles (user_id) on delete restrict,

  status                 public.booking_status not null default 'pending',
  payment_status         public.booking_payment_status not null default 'unpaid',
  payment_option         public.payment_option not null,

  -- Financial snapshot at booking time.
  course_price_agorot    integer not null check (course_price_agorot > 0),
  commission_rate_bps    integer not null check (commission_rate_bps between 0 and 10000),
  commission_agorot      integer not null check (commission_agorot >= 0),
  deposit_agorot         integer check (deposit_agorot > 0),
  amount_online_agorot   integer not null check (amount_online_agorot >= 0),
  amount_offline_agorot  integer not null check (amount_offline_agorot >= 0),

  parent_notes           text check (char_length(parent_notes) <= 1000),
  idempotency_key        text unique,

  confirmed_at           timestamptz,
  rejected_at            timestamptz,
  canceled_at            timestamptz,
  canceled_by_role       public.user_role,
  cancel_reason          text check (char_length(cancel_reason) <= 1000),
  completed_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  constraint bookings_amounts_cover_price check (
    amount_online_agorot + amount_offline_agorot = course_price_agorot
  ),
  -- Commission = round(price × rate / 10 000), half away from zero, in agorot.
  constraint bookings_commission_matches_rate check (
    commission_agorot = round(course_price_agorot::numeric * commission_rate_bps / 10000)
  ),
  constraint bookings_payment_option_amounts check (
    (payment_option = 'full_online' and amount_offline_agorot = 0 and deposit_agorot is null)
    or (payment_option = 'deposit_online' and deposit_agorot is not null
        and amount_online_agorot = deposit_agorot and deposit_agorot < course_price_agorot)
    or (payment_option = 'cash' and amount_online_agorot = 0 and deposit_agorot is null)
  ),
  constraint bookings_cancellation_fields check (
    status <> 'canceled' or (canceled_at is not null and canceled_by_role is not null)
  )
);

comment on table public.bookings is 'Course registrations. Status and payment status are independent.';
-- Prevents duplicate active registrations of the same child in the same course.
create unique index bookings_one_active_per_child on public.bookings (course_id, child_id)
  where status in ('pending', 'confirmed');
create index bookings_course_idx on public.bookings (course_id, status);
create index bookings_parent_idx on public.bookings (parent_id, created_at desc);
create index bookings_instructor_idx on public.bookings (instructor_id, created_at desc);

create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create or replace function public.bookings_set_instructor()
returns trigger
language plpgsql
as $$
begin
  select c.instructor_id into new.instructor_id from public.courses c where c.id = new.course_id;
  if new.instructor_id is null then
    raise exception 'Course % does not exist', new.course_id using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger bookings_set_instructor before insert or update of course_id on public.bookings
  for each row execute function public.bookings_set_instructor();

-- -----------------------------------------------------------------------------
-- Payment transactions (one row per attempt/charge, any provider incl. cash).
-- -----------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null references public.bookings (id) on delete restrict,
  kind                public.payment_kind not null,
  method              public.payment_method not null,
  -- Provider adapter key, e.g. 'simulated', 'cash'. See src/features/payments/providers.
  provider            text not null check (provider ~ '^[a-z][a-z0-9_]*$'),
  provider_reference  text,
  amount_agorot       integer not null check (amount_agorot > 0),
  currency            char(3) not null default 'ILS' check (currency = 'ILS'),
  status              public.payment_transaction_status not null default 'pending',
  failure_reason      text,
  -- For cash payments: the instructor/admin who confirmed receipt.
  confirmed_by        uuid references public.users (id) on delete restrict,
  metadata            jsonb not null default '{}'::jsonb,
  idempotency_key     text unique,
  succeeded_at        timestamptz,
  failed_at           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint payments_provider_reference_unique unique (provider, provider_reference),
  constraint payments_cash_method check ((method = 'cash') = (provider = 'cash'))
);

comment on table public.payments is 'Payment transactions. Never contains raw card data.';
create index payments_booking_idx on public.payments (booking_id);
create index payments_status_idx on public.payments (status, created_at desc);

create trigger payments_set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Commissions (one per booking; snapshot of base amount and rate).
-- -----------------------------------------------------------------------------
create table public.commissions (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null unique references public.bookings (id) on delete restrict,
  instructor_id       uuid not null references public.instructor_profiles (user_id) on delete restrict,
  base_amount_agorot  integer not null check (base_amount_agorot > 0),
  rate_bps            integer not null check (rate_bps between 0 and 10000),
  amount_agorot       integer not null check (amount_agorot >= 0),
  status              public.commission_status not null default 'pending',
  reason              text,
  earned_at           timestamptz,
  reversed_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint commissions_amount_matches_rate check (
    amount_agorot = round(base_amount_agorot::numeric * rate_bps / 10000)
  )
);

create index commissions_instructor_idx on public.commissions (instructor_id, status);

create trigger commissions_set_updated_at before update on public.commissions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Refunds (policy is NOT hardcoded; amounts/approval decided by the refunds service).
-- -----------------------------------------------------------------------------
create table public.refunds (
  id                  uuid primary key default gen_random_uuid(),
  payment_id          uuid not null references public.payments (id) on delete restrict,
  booking_id          uuid not null references public.bookings (id) on delete restrict,
  amount_agorot       integer not null check (amount_agorot > 0),
  reason              text check (char_length(reason) <= 1000),
  status              public.refund_status not null default 'requested',
  requested_by        uuid references public.users (id) on delete restrict,
  approved_by         uuid references public.users (id) on delete restrict,
  provider_reference  text,
  failure_reason      text,
  processed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index refunds_booking_idx on public.refunds (booking_id);
create index refunds_status_idx on public.refunds (status);

create trigger refunds_set_updated_at before update on public.refunds
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Instructor settlements (payouts of collected funds minus commissions).
-- -----------------------------------------------------------------------------
create table public.instructor_settlements (
  id                      uuid primary key default gen_random_uuid(),
  instructor_id           uuid not null references public.instructor_profiles (user_id) on delete restrict,
  period_start            date not null,
  period_end              date not null,
  gross_collected_agorot  integer not null default 0 check (gross_collected_agorot >= 0),
  commission_agorot       integer not null default 0 check (commission_agorot >= 0),
  refunds_agorot          integer not null default 0 check (refunds_agorot >= 0),
  net_payout_agorot       integer not null,
  status                  public.settlement_status not null default 'pending',
  payout_reference        text,
  notes                   text,
  created_by              uuid references public.users (id) on delete restrict,
  paid_at                 timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint instructor_settlements_period check (period_end >= period_start),
  constraint instructor_settlements_net check (
    net_payout_agorot = gross_collected_agorot - commission_agorot - refunds_agorot
  )
);

create index instructor_settlements_instructor_idx on public.instructor_settlements (instructor_id, period_start desc);

create trigger instructor_settlements_set_updated_at before update on public.instructor_settlements
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Append-only financial ledger. Sign convention (instructor perspective):
--   positive = platform owes the instructor more; negative = instructor owes more.
--   online_payment (+), commission (−), commission_reversal (+),
--   refund (−), settlement_payout (−), adjustment (±).
--   Cash paid directly to the instructor does not change what the platform owes,
--   so it is recorded in payments only — but its commission (−) is still ledgered.
-- -----------------------------------------------------------------------------
create table public.financial_ledger_entries (
  id              bigint generated always as identity primary key,
  instructor_id   uuid not null references public.instructor_profiles (user_id) on delete restrict,
  entry_type      public.ledger_entry_type not null,
  amount_agorot   integer not null check (amount_agorot <> 0),
  booking_id      uuid references public.bookings (id) on delete restrict,
  payment_id      uuid references public.payments (id) on delete restrict,
  refund_id       uuid references public.refunds (id) on delete restrict,
  commission_id   uuid references public.commissions (id) on delete restrict,
  settlement_id   uuid references public.instructor_settlements (id) on delete restrict,
  description     text,
  created_by      uuid references public.users (id) on delete restrict,
  created_at      timestamptz not null default now()
);

comment on table public.financial_ledger_entries is 'Append-only financial audit trail; balances are SUM(amount_agorot).';
create index financial_ledger_instructor_idx on public.financial_ledger_entries (instructor_id, created_at desc);
create index financial_ledger_booking_idx on public.financial_ledger_entries (booking_id);

create trigger financial_ledger_entries_append_only before update or delete on public.financial_ledger_entries
  for each row execute function public.prevent_mutation();
