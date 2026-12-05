-- =============================================================================
-- Migration: administrative audit log
-- Owner   : features/administration (written through src/services/audit-log)
-- Append-only. actor_id intentionally has no FK so log entries outlive accounts.
-- =============================================================================

create table public.audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid,
  actor_role   public.user_role,
  -- '<entity>.<verb>', e.g. 'course.suspended', 'settings.updated'.
  action       text not null check (action ~ '^[a-z][a-z_]*\.[a-z][a-z_]*$'),
  entity_type  text not null check (entity_type ~ '^[a-z][a-z_]*$'),
  entity_id    text,
  before_data  jsonb,
  after_data   jsonb,
  metadata     jsonb not null default '{}'::jsonb,
  ip_address   inet,
  user_agent   text,
  created_at   timestamptz not null default now()
);

comment on table public.audit_logs is 'Append-only log of important administrative and financial actions.';
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.prevent_mutation();
