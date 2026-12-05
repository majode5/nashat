-- =============================================================================
-- Migration: catalog (regions, locations, activity categories)
-- Owner   : features/locations, features/categories
-- Admin-configurable reference data. Geographic expansion = inserting rows.
-- =============================================================================

create table public.regions (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        jsonb not null check (public.is_localized_text(name)),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.regions is 'Geographic regions grouping locations (e.g. the Triangle).';

create table public.locations (
  id          uuid primary key default gen_random_uuid(),
  region_id   uuid not null references public.regions (id) on delete restrict,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        jsonb not null check (public.is_localized_text(name)),
  latitude    numeric(9, 6) check (latitude between -90 and 90),
  longitude   numeric(9, 6) check (longitude between -180 and 180),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.locations is 'Cities/towns where activities take place. Deactivate instead of deleting.';
create index locations_region_idx on public.locations (region_id);
create index locations_active_idx on public.locations (sort_order) where is_active;

create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         jsonb not null check (public.is_localized_text(name)),
  description  jsonb check (description is null or public.is_localized_text(description)),
  -- Key from the icon allow-list in src/features/categories/domain/category-icons.ts
  icon         text not null default 'sparkles' check (icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active    boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.categories is 'Activity categories, managed by administrators.';
create index categories_active_idx on public.categories (sort_order) where is_active;

create trigger regions_set_updated_at before update on public.regions
  for each row execute function public.set_updated_at();
create trigger locations_set_updated_at before update on public.locations
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
