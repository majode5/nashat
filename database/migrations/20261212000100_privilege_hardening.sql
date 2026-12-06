-- =============================================================================
-- Stage 8 — privilege hardening (defence in depth)
--
-- Supabase grants every API role ALL on public tables and relies on row-level
-- security. Two of those privileges are not covered by RLS at all:
--   * TRUNCATE skips RLS policies and row triggers (append-only guards).
--   * REFERENCES / TRIGGER let a role attach constraints or triggers.
-- The API never needs them, so anon and authenticated lose them here.
--
-- The public read-model views run with their owner's rights (security_invoker
-- = false) so they can expose a safe subset of protected tables. They are
-- read-only today because each one joins several tables; revoking writes makes
-- that independent of how a future version of a view is written.
--
-- Idempotent: REVOKE of a privilege that is not held is a no-op.
-- =============================================================================

do $$
declare
  rel record;
begin
  for rel in
    select c.relname, c.relkind
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
  loop
    if rel.relkind in ('r', 'p') then
      execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', rel.relname);
    else
      execute format(
        'revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated',
        rel.relname
      );
    end if;
  end loop;
end;
$$;

-- Objects created later by the migrating role start without these privileges.
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
