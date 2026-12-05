-- =============================================================================
-- Migration: account provisioning and rate limiting (Stage 3)
-- Owner   : features/authentication
--
-- 1. When Supabase Auth (or the local development provider) creates an
--    auth.users row from the sign-up form, the application account and the
--    role profile are created in the same transaction. The role comes from the
--    sign-up metadata but can ONLY be 'parent' or 'instructor' — administrator
--    accounts are never self-service.
-- 2. A fixed-window rate limiter used by the server for sign-in, sign-up and
--    password-reset attempts. Not reachable through the public API.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Instructor slug generator (public profile URL). Instructors can choose a
-- nicer slug later from their profile settings.
-- -----------------------------------------------------------------------------
create or replace function public.generate_instructor_slug()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := 'coach-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    exit when not exists (select 1 from public.instructor_profiles p where p.slug = candidate);
  end loop;
  return candidate;
end;
$$;

-- -----------------------------------------------------------------------------
-- Account provisioning from sign-up metadata.
-- Expected raw_user_meta_data keys (set by the server, validated with Zod):
--   full_name (required — rows without it are ignored: seeds, dashboard-created
--   users), role ('parent' | 'instructor'), phone, location_slug,
--   instructor_kind ('individual' | 'center'), display_name.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta          jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  account_role  public.user_role;
  location      uuid;
  display       text;
begin
  if not (meta ? 'full_name') then
    return new;
  end if;

  -- Never trust the requested role beyond the two self-service roles.
  account_role := case when meta ->> 'role' = 'instructor' then 'instructor' else 'parent' end::public.user_role;

  select l.id into location
  from public.locations l
  where l.slug = meta ->> 'location_slug' and l.is_active;

  insert into public.users (id, role, full_name, email, phone)
  values (
    new.id,
    account_role,
    btrim(meta ->> 'full_name'),
    lower(new.email),
    nullif(btrim(coalesce(meta ->> 'phone', '')), '')
  );

  if account_role = 'parent' then
    insert into public.parent_profiles (user_id, location_id) values (new.id, location);
  else
    display := coalesce(nullif(btrim(coalesce(meta ->> 'display_name', '')), ''), btrim(meta ->> 'full_name'));
    insert into public.instructor_profiles (user_id, kind, display_name, slug, location_id)
    values (
      new.id,
      case when meta ->> 'instructor_kind' = 'center' then 'center' else 'individual' end::public.instructor_kind,
      display,
      public.generate_instructor_slug(),
      location
    );
  end if;

  return new;
end;
$$;

comment on function public.handle_new_auth_user() is
  'Creates public.users + parent/instructor profile for self-service sign-ups (role limited to parent/instructor).';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keeps the contact e-mail in public.users in step with the login e-mail.
create or replace function public.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_auth_user_email();

revoke execute on function public.handle_new_auth_user(), public.sync_auth_user_email(), public.generate_instructor_slug()
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Rate limiting (fixed window). Buckets are hashed by the server, so no raw
-- e-mail addresses or IP addresses are stored.
-- -----------------------------------------------------------------------------
create table public.rate_limit_hits (
  bucket        text not null check (char_length(bucket) <= 200),
  window_start  timestamptz not null,
  hits          integer not null default 0 check (hits >= 0),
  primary key (bucket, window_start)
);

comment on table public.rate_limit_hits is 'Fixed-window counters for abuse protection (server-only).';

alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- Records one attempt and returns true while the bucket is within its limit.
create or replace function public.consume_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_window timestamptz;
  total integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit' using errcode = '22023';
  end if;

  current_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limit_hits as h (bucket, window_start, hits)
  values (p_bucket, current_window, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning h.hits into total;

  -- Opportunistic cleanup keeps the table small without a scheduled job.
  if random() < 0.02 then
    delete from public.rate_limit_hits where window_start < now() - interval '2 days';
  end if;

  return total <= p_limit;
end;
$$;

revoke execute on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- The login e-mail is owned by the auth provider. Users may update their own
-- row (name, phone), but changing public.users.email directly would let one
-- account squat on another person's address and block that person's sign-up.
-- The e-mail now follows auth.users only (sync_auth_user_email is privileged).
-- -----------------------------------------------------------------------------
create or replace function public.users_guard_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  if not public.is_privileged()
     and (new.role, new.status, new.is_demo, new.deleted_at, new.email)
         is distinct from (old.role, old.status, old.is_demo, old.deleted_at, old.email) then
    raise exception 'Only administrators can change role, status, e-mail or account flags'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
