-- =============================================================================
-- Migration: users and role profiles
-- Owner   : features/authentication, features/parents, features/instructors
-- Identity lives in Supabase `auth.users`; `public.users` holds the application
-- account (role, status). Role-specific data lives in separate profile tables.
-- Users are never hard-deleted once they have financial history (FKs restrict);
-- accounts are suspended or anonymised instead.
-- =============================================================================

create table public.users (
  id               uuid primary key references auth.users (id) on delete cascade,
  role             public.user_role not null default 'parent',
  status           public.account_status not null default 'active',
  full_name        text not null check (char_length(btrim(full_name)) between 2 and 120),
  email            text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone            text check (phone is null or phone ~ '^\+?[0-9]{9,15}$'),
  avatar_path      text,
  preferred_locale text not null default 'ar' check (preferred_locale in ('ar', 'he', 'en')),
  -- Marks fictional demonstration accounts; everything demo hangs off these users.
  is_demo          boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);

comment on table public.users is 'Application accounts (1:1 with auth.users). role/status/is_demo are admin-controlled.';
create unique index users_email_unique on public.users (lower(email)) where email is not null;
create index users_role_idx on public.users (role) where deleted_at is null;
create index users_demo_idx on public.users (id) where is_demo;

create trigger users_set_updated_at before update on public.users
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Authorization helpers (used by RLS policies and guard triggers)
-- -----------------------------------------------------------------------------

-- Role of the signed-in user, or NULL for anonymous / suspended / deleted users.
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select u.role
  from public.users u
  where u.id = auth.uid()
    and u.status = 'active'
    and u.deleted_at is null;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- True for trusted server-side contexts: administrators, the service role,
-- database owners and SECURITY DEFINER business functions.
create or replace function public.is_privileged()
returns boolean
language sql
stable
as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin();
$$;

comment on function public.is_privileged() is
  'True for admin users, the service role and SECURITY DEFINER functions owned by postgres.';

-- Prevents users from escalating their own role/status/demo flag.
create or replace function public.users_guard_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  if not public.is_privileged()
     and (new.role, new.status, new.is_demo, new.deleted_at)
         is distinct from (old.role, old.status, old.is_demo, old.deleted_at) then
    raise exception 'Only administrators can change role, status or account flags'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger users_guard_privileged_columns before update on public.users
  for each row execute function public.users_guard_privileged_columns();

-- -----------------------------------------------------------------------------
-- Parent profiles and children
-- -----------------------------------------------------------------------------

create table public.parent_profiles (
  user_id      uuid primary key references public.users (id) on delete cascade,
  location_id  uuid references public.locations (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.parent_profiles is 'Parent-specific data. Contact details live on users.';

create trigger parent_profiles_set_updated_at before update on public.parent_profiles
  for each row execute function public.set_updated_at();

-- Data minimisation: only a first name (or nickname) and birth date, which is
-- required to validate course age ranges. No ID numbers, photos or medical data.
create table public.children (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references public.parent_profiles (user_id) on delete cascade,
  first_name  text not null check (char_length(btrim(first_name)) between 1 and 60),
  birth_date  date not null check (birth_date > date '2000-01-01'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.children is 'Minimal child records (first name + birth date only).';
create index children_parent_idx on public.children (parent_id);

create trigger children_set_updated_at before update on public.children
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Instructor profiles (individual instructors and activity centers)
-- -----------------------------------------------------------------------------

create table public.instructor_profiles (
  user_id             uuid primary key references public.users (id) on delete cascade,
  kind                public.instructor_kind not null default 'individual',
  display_name        text not null check (char_length(btrim(display_name)) between 2 and 120),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  headline            text check (char_length(headline) <= 160),
  bio                 text check (char_length(bio) <= 4000),
  avatar_path         text,
  cover_path          text,
  location_id         uuid references public.locations (id) on delete set null,
  years_experience    smallint check (years_experience between 0 and 80),
  public_phone        text check (public_phone is null or public_phone ~ '^\+?[0-9]{9,15}$'),
  public_whatsapp     text check (public_whatsapp is null or public_whatsapp ~ '^\+?[0-9]{9,15}$'),
  public_email        text check (public_email is null or public_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website_url         text check (website_url is null or website_url ~* '^https://'),
  show_contact_info   boolean not null default true,
  status              public.instructor_status not null default 'pending',
  status_reason       text,
  approved_at         timestamptz,
  approved_by         uuid references public.users (id) on delete set null,
  -- Denormalised rating cache, maintained by the reviews module.
  rating_average      numeric(3, 2) not null default 0 check (rating_average between 0 and 5),
  rating_count        integer not null default 0 check (rating_count >= 0),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.instructor_profiles is 'Public instructor / activity-center profiles. Visible once approved.';
create index instructor_profiles_status_idx on public.instructor_profiles (status);
create index instructor_profiles_location_idx on public.instructor_profiles (location_id);

create trigger instructor_profiles_set_updated_at before update on public.instructor_profiles
  for each row execute function public.set_updated_at();

-- Instructors manage their own profile but cannot approve themselves or edit
-- their rating cache.
create or replace function public.instructor_profiles_guard_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_privileged() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.approved_at is not null or new.approved_by is not null
       or new.rating_count <> 0 or new.rating_average <> 0 then
      raise exception 'New instructor profiles must start as pending' using errcode = '42501';
    end if;
  elsif (new.status, new.status_reason, new.approved_at, new.approved_by, new.rating_average, new.rating_count)
        is distinct from
        (old.status, old.status_reason, old.approved_at, old.approved_by, old.rating_average, old.rating_count) then
    raise exception 'Only administrators can change approval status or ratings' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger instructor_profiles_guard_columns before insert or update on public.instructor_profiles
  for each row execute function public.instructor_profiles_guard_columns();
