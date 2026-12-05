-- =============================================================================
-- Migration: subscription plans, add-ons, instructor subscriptions, invoices,
--            and admin-editable platform settings
-- Owner   : features/subscriptions, features/administration
-- All prices/limits/rates live here (not in source code) and are editable from
-- the administrator dashboard. Invoices snapshot the prices in force when they
-- were issued, so later price changes never rewrite history.
-- =============================================================================

create table public.subscription_plans (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[a-z][a-z0-9_]*$'),
  name                  jsonb not null check (public.is_localized_text(name)),
  description           jsonb check (description is null or public.is_localized_text(description)),
  -- NULL means unlimited active courses.
  max_active_courses    integer check (max_active_courses is null or max_active_courses > 0),
  monthly_price_agorot  integer not null check (monthly_price_agorot >= 0),
  is_active             boolean not null default true,
  sort_order            integer not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.subscription_plans is 'Listing plans. max_active_courses NULL = unlimited.';

create table public.subscription_addons (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[a-z][a-z0-9_]*$'),
  name                  jsonb not null check (public.is_localized_text(name)),
  description           jsonb check (description is null or public.is_localized_text(description)),
  monthly_price_agorot  integer not null check (monthly_price_agorot >= 0),
  is_active             boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.subscription_addons is 'Optional paid add-ons (e.g. booking & payments), priced independently of plans.';

-- Key/value settings with JSON values, validated in application code by the
-- schemas in src/config/platform-settings.ts.
create table public.platform_settings (
  key          text primary key check (key ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$'),
  value        jsonb not null,
  description  text,
  -- Public settings may be read by anonymous visitors (e.g. trial length shown on pricing page).
  is_public    boolean not null default false,
  updated_by   uuid references public.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.platform_settings is 'Admin-editable business settings (commission rate, trial length, …).';

create table public.instructor_subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  instructor_id             uuid not null references public.instructor_profiles (user_id) on delete restrict,
  -- During the trial this is the plan the instructor selected for afterwards.
  plan_id                   uuid not null references public.subscription_plans (id) on delete restrict,
  status                    public.subscription_status not null,
  trial_starts_at           timestamptz,
  trial_ends_at             timestamptz,
  current_period_start      timestamptz,
  current_period_end        timestamptz,
  auto_renew                boolean not null default false,
  auto_renew_consented_at   timestamptz,
  cancel_at_period_end      boolean not null default false,
  canceled_at               timestamptz,
  -- Opaque token/reference from the payment provider. Raw card data is never stored.
  provider_customer_ref     text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint instructor_subscriptions_trial_range check (
    (trial_starts_at is null and trial_ends_at is null)
    or (trial_starts_at is not null and trial_ends_at > trial_starts_at)
  ),
  constraint instructor_subscriptions_period_range check (
    current_period_start is null or current_period_end is null or current_period_end > current_period_start
  ),
  -- Automatic renewal requires recorded explicit consent.
  constraint instructor_subscriptions_renewal_consent check (not auto_renew or auto_renew_consented_at is not null),
  constraint instructor_subscriptions_trialing_has_trial check (status <> 'trialing' or trial_ends_at is not null)
);

comment on table public.instructor_subscriptions is 'Instructor subscription lifecycle, including the free trial.';
-- At most one open subscription per instructor.
create unique index instructor_subscriptions_one_open on public.instructor_subscriptions (instructor_id)
  where status in ('trialing', 'active', 'past_due');
-- The free trial can be granted only once per instructor.
create unique index instructor_subscriptions_one_trial on public.instructor_subscriptions (instructor_id)
  where trial_starts_at is not null;
create index instructor_subscriptions_trial_end_idx on public.instructor_subscriptions (trial_ends_at)
  where status = 'trialing';

create table public.instructor_subscription_addons (
  id               uuid primary key default gen_random_uuid(),
  subscription_id  uuid not null references public.instructor_subscriptions (id) on delete cascade,
  addon_id         uuid not null references public.subscription_addons (id) on delete restrict,
  status           public.addon_status not null default 'active',
  activated_at     timestamptz not null default now(),
  canceled_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint instructor_subscription_addons_cancel check (status <> 'canceled' or canceled_at is not null)
);

create unique index instructor_subscription_addons_one_active
  on public.instructor_subscription_addons (subscription_id, addon_id) where status = 'active';

create table public.subscription_invoices (
  id                    uuid primary key default gen_random_uuid(),
  subscription_id       uuid not null references public.instructor_subscriptions (id) on delete restrict,
  instructor_id         uuid not null references public.instructor_profiles (user_id) on delete restrict,
  period_start          timestamptz not null,
  period_end            timestamptz not null,
  -- Price snapshot at issue time (historical prices are preserved).
  plan_code             text not null,
  plan_price_agorot     integer not null check (plan_price_agorot >= 0),
  addons_price_agorot   integer not null default 0 check (addons_price_agorot >= 0),
  discount_agorot       integer not null default 0 check (discount_agorot >= 0),
  total_agorot          integer not null check (total_agorot >= 0),
  line_items            jsonb not null default '[]'::jsonb,
  status                public.invoice_status not null default 'draft',
  issued_at             timestamptz,
  paid_at               timestamptz,
  provider              text,
  provider_reference    text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint subscription_invoices_period check (period_end > period_start),
  constraint subscription_invoices_total check (
    total_agorot = plan_price_agorot + addons_price_agorot - discount_agorot
  )
);

create index subscription_invoices_instructor_idx on public.subscription_invoices (instructor_id, period_start desc);
create index subscription_invoices_status_idx on public.subscription_invoices (status);

create trigger subscription_plans_set_updated_at before update on public.subscription_plans
  for each row execute function public.set_updated_at();
create trigger subscription_addons_set_updated_at before update on public.subscription_addons
  for each row execute function public.set_updated_at();
create trigger platform_settings_set_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();
create trigger instructor_subscriptions_set_updated_at before update on public.instructor_subscriptions
  for each row execute function public.set_updated_at();
create trigger instructor_subscription_addons_set_updated_at before update on public.instructor_subscription_addons
  for each row execute function public.set_updated_at();
create trigger subscription_invoices_set_updated_at before update on public.subscription_invoices
  for each row execute function public.set_updated_at();
