-- =============================================================================
-- LOCAL VERIFICATION ONLY — never run against a real Supabase project.
-- Emulates the parts of Supabase that the migrations depend on, so the schema
-- can be verified on a plain PostgreSQL server (CI, offline development):
--   * schema `auth` with `auth.users` and `auth.uid()`
--   * roles `anon`, `authenticated`, `service_role` and their default grants
-- `auth.uid()` reads the JWT subject the same way Supabase does, so tests can
-- impersonate a user with: set local role authenticated;
--                          set local request.jwt.claims = '{"sub": "<uuid>"}';
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

create schema if not exists auth;

-- Subset of Supabase's auth.users. The extra columns let the LOCAL auth
-- provider (development only, src/features/authentication/providers/local)
-- store credentials the way Supabase Auth does.
create table if not exists auth.users (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  created_at timestamptz not null default now()
);
alter table auth.users add column if not exists encrypted_password text;
alter table auth.users add column if not exists email_confirmed_at timestamptz;
alter table auth.users add column if not exists last_sign_in_at timestamptz;
alter table auth.users add column if not exists raw_app_meta_data jsonb not null default '{}'::jsonb;
alter table auth.users add column if not exists raw_user_meta_data jsonb not null default '{}'::jsonb;
alter table auth.users add column if not exists updated_at timestamptz not null default now();
create unique index if not exists users_email_key on auth.users (lower(email));

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Supabase grants table privileges to API roles by default and relies on RLS.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
