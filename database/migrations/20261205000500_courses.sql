-- =============================================================================
-- Migration: courses, weekly schedules, images and daily statistics
-- Owner   : features/courses
-- Draft courses may be incomplete; any publicly listed status requires the full
-- publication data set (enforced by CHECK constraint, and by business triggers
-- added in Stage 4 for cross-table rules such as "at least one schedule slot").
-- Money is stored as integer agorot (1 ₪ = 100 agorot) — never floats.
-- =============================================================================

create table public.courses (
  id                  uuid primary key default gen_random_uuid(),
  instructor_id       uuid not null references public.instructor_profiles (user_id) on delete restrict,
  category_id         uuid references public.categories (id) on delete restrict,
  location_id         uuid references public.locations (id) on delete restrict,

  title               text check (char_length(btrim(title)) between 3 and 140),
  summary             text check (char_length(summary) <= 280),
  description         text check (char_length(btrim(description)) between 20 and 8000),
  venue_name          text check (char_length(venue_name) <= 140),
  venue_address       text check (char_length(venue_address) <= 240),

  min_age             smallint check (min_age between 0 and 18),
  max_age             smallint check (max_age between 0 and 18),

  -- A specific, positive total price is mandatory for publication ("contact us" is impossible).
  price_agorot        integer check (price_agorot > 0),
  currency            char(3) not null default 'ILS' check (currency = 'ILS'),

  start_date          date,
  end_date            date,
  sessions_count      smallint check (sessions_count between 1 and 1000),
  capacity            smallint check (capacity between 1 and 500),
  -- Seats held by pending/confirmed bookings. The CHECK below makes overbooking
  -- impossible even under concurrent booking transactions.
  reserved_seats      smallint not null default 0 check (reserved_seats >= 0),

  cover_image_path    text,

  booking_enabled     boolean not null default false,
  allow_cash_payment  boolean not null default false,
  deposit_agorot      integer check (deposit_agorot > 0),

  status              public.course_status not null default 'draft',
  status_reason       text check (char_length(status_reason) <= 500),
  status_changed_at   timestamptz not null default now(),
  submitted_at        timestamptz,
  published_at        timestamptz,

  view_count          integer not null default 0 check (view_count >= 0),
  rating_average      numeric(3, 2) not null default 0 check (rating_average between 0 and 5),
  rating_count        integer not null default 0 check (rating_count >= 0),

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint courses_age_range check (min_age is null or max_age is null or min_age <= max_age),
  constraint courses_date_range check (start_date is null or end_date is null or end_date >= start_date),
  constraint courses_capacity_not_exceeded check (capacity is null or reserved_seats <= capacity),
  constraint courses_deposit_below_price check (
    deposit_agorot is null or price_agorot is null or deposit_agorot < price_agorot
  ),
  constraint courses_publication_requirements check (
    status not in ('pending_approval', 'published', 'full')
    or (
          title is not null
      and description is not null
      and category_id is not null
      and location_id is not null
      and min_age is not null
      and max_age is not null
      and price_agorot is not null
      and start_date is not null
      and end_date is not null
      and sessions_count is not null
      and capacity is not null
      and cover_image_path is not null
    )
  )
);

comment on table public.courses is 'Courses/activities published by instructors.';
comment on column public.courses.price_agorot is 'Total course price in agorot (₪1 = 100). Mandatory before publication.';
comment on column public.courses.reserved_seats is 'Seats held by active bookings; CHECK prevents exceeding capacity.';

-- Marketplace search: only publicly listed statuses are indexed.
create index courses_public_search_idx on public.courses (category_id, location_id, start_date)
  where status in ('published', 'full');
create index courses_public_age_idx on public.courses (min_age, max_age)
  where status in ('published', 'full');
create index courses_public_price_idx on public.courses (price_agorot)
  where status in ('published', 'full');
create index courses_instructor_status_idx on public.courses (instructor_id, status);
create index courses_end_date_idx on public.courses (end_date)
  where status in ('published', 'full', 'pending_approval');

create trigger courses_set_updated_at before update on public.courses
  for each row execute function public.set_updated_at();

-- Instructors edit their own courses, but cannot self-publish (publishing goes
-- through a SECURITY DEFINER service function that checks subscription limits),
-- cannot lift a suspension and cannot touch counters maintained by the system.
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

  if new.status is distinct from old.status and new.status not in ('draft', 'pending_approval', 'archived') then
    raise exception 'Instructors cannot set course status to %', new.status using errcode = '42501';
  end if;

  if (new.instructor_id, new.reserved_seats, new.view_count, new.rating_average, new.rating_count, new.published_at)
     is distinct from
     (old.instructor_id, old.reserved_seats, old.view_count, old.rating_average, old.rating_count, old.published_at) then
    raise exception 'System-managed course fields cannot be changed directly' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger courses_guard_columns before insert or update on public.courses
  for each row execute function public.courses_guard_columns();

-- -----------------------------------------------------------------------------
-- Weekly schedule: one row per weekly session slot.
-- day_of_week follows the Israeli week: 0 = Sunday ... 6 = Saturday.
-- -----------------------------------------------------------------------------
create table public.course_schedules (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses (id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6),
  start_time   time not null,
  end_time     time not null,
  created_at   timestamptz not null default now(),
  constraint course_schedules_time_range check (end_time > start_time),
  constraint course_schedules_unique_slot unique (course_id, day_of_week, start_time)
);

comment on table public.course_schedules is 'Weekly session slots. 0 = Sunday … 6 = Saturday.';
create index course_schedules_day_idx on public.course_schedules (day_of_week, course_id);

-- -----------------------------------------------------------------------------
-- Gallery images (the cover image is courses.cover_image_path).
-- -----------------------------------------------------------------------------
create table public.course_images (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references public.courses (id) on delete cascade,
  storage_path  text not null,
  alt_text      text check (char_length(alt_text) <= 200),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create index course_images_course_idx on public.course_images (course_id, sort_order);

-- -----------------------------------------------------------------------------
-- Aggregated per-day statistics (views, inquiries) for instructor dashboards.
-- -----------------------------------------------------------------------------
create table public.course_daily_stats (
  course_id   uuid not null references public.courses (id) on delete cascade,
  stat_date   date not null,
  views       integer not null default 0 check (views >= 0),
  inquiries   integer not null default 0 check (inquiries >= 0),
  primary key (course_id, stat_date)
);
