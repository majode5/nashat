-- =============================================================================
-- Migration: foundation helpers
-- Purpose : Generic trigger functions and validation helpers shared by every
--           module. Contains NO business rules.
-- =============================================================================

-- Keeps `updated_at` current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Trigger: sets updated_at = now() on UPDATE.';

-- Blocks UPDATE/DELETE on append-only tables (audit log, financial ledger).
-- The only exception is the explicit demonstration-data purge, which sets the
-- transaction-local flag `nashat.allow_demo_purge = on` (see DATABASE.md).
create or replace function public.prevent_mutation()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('nashat.allow_demo_purge', true), 'off') = 'on' then
    return old;
  end if;
  raise exception 'Table "%" is append-only; % is not allowed', tg_table_name, tg_op
    using errcode = 'P0001', hint = 'Insert a compensating entry instead.';
end;
$$;

comment on function public.prevent_mutation() is
  'Trigger: makes a table append-only (blocks UPDATE and DELETE).';

-- Validates a localized text object: {"ar": "...", "he": "...", "en": "..."}.
-- Arabic is mandatory (initial launch language); other locales are optional so
-- Hebrew/English can be added later without a schema change.
create or replace function public.is_localized_text(value jsonb)
returns boolean
language sql
immutable
as $$
  -- coalesce: a NULL result would make a CHECK constraint pass silently.
  select coalesce(
    jsonb_typeof(value) = 'object'
    and jsonb_typeof(value -> 'ar') = 'string'
    and length(btrim(value ->> 'ar')) > 0
    and not exists (
      select 1 from jsonb_object_keys(value) as k(key) where k.key not in ('ar', 'he', 'en')
    ),
    false
  );
$$;

comment on function public.is_localized_text(jsonb) is
  'True when the JSON object holds a non-empty "ar" string and only supported locale keys.';
