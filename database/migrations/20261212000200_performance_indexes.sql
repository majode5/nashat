-- =============================================================================
-- Stage 8 — indexes for frequent lookups found in the performance review
--
--   * Search filtered by town only (the most common filter): the existing
--     public search index starts with category_id, so a town-only filter
--     could not use it.
--   * Foreign keys looked up on every delete/cascade or per-payment refund
--     check: bookings.child_id (deleting a child), refunds.payment_id and
--     financial_ledger_entries.payment_id (refund and ledger views per payment).
-- Additive and idempotent.
-- =============================================================================

create index if not exists courses_public_location_idx
  on public.courses (location_id, start_date)
  where status in ('published', 'full');

create index if not exists bookings_child_idx on public.bookings (child_id);
create index if not exists refunds_payment_idx on public.refunds (payment_id);
create index if not exists financial_ledger_entries_payment_idx
  on public.financial_ledger_entries (payment_id)
  where payment_id is not null;
