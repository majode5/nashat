-- =============================================================================
-- Migration: enumerated types
-- Purpose : Closed sets of states. Open-ended or admin-configurable sets
--           (categories, locations, notification types) are tables/text instead.
-- =============================================================================

create type public.user_role as enum ('parent', 'instructor', 'admin');
create type public.account_status as enum ('active', 'suspended');

create type public.instructor_kind as enum ('individual', 'center');
create type public.instructor_status as enum ('pending', 'approved', 'rejected', 'suspended');

-- Course lifecycle (see docs/BUSINESS_RULES.md#course-statuses).
create type public.course_status as enum (
  'draft',
  'pending_approval',
  'published',
  'full',
  'completed',
  'expired',
  'suspended',
  'archived'
);

create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'expired');
create type public.addon_status as enum ('active', 'canceled');
create type public.invoice_status as enum ('draft', 'open', 'paid', 'void', 'uncollectible');

-- Booking status and payment status are deliberately separate dimensions.
create type public.booking_status as enum ('pending', 'confirmed', 'rejected', 'canceled', 'completed');
create type public.booking_payment_status as enum (
  'unpaid',
  'pending',
  'deposit_paid',
  'paid',
  'partially_refunded',
  'refunded'
);
create type public.payment_option as enum ('full_online', 'deposit_online', 'cash');

create type public.payment_method as enum ('card', 'bit', 'cash');
create type public.payment_kind as enum ('full', 'deposit', 'balance');
create type public.payment_transaction_status as enum ('pending', 'succeeded', 'failed', 'canceled');

create type public.commission_status as enum ('pending', 'earned', 'reversed', 'waived');
create type public.refund_status as enum ('requested', 'approved', 'rejected', 'processing', 'succeeded', 'failed');
create type public.settlement_status as enum ('pending', 'processing', 'paid', 'failed', 'canceled');
create type public.ledger_entry_type as enum (
  'online_payment',
  'commission',
  'commission_reversal',
  'refund',
  'settlement_payout',
  'adjustment'
);

create type public.review_status as enum ('published', 'hidden', 'flagged');
create type public.message_moderation_status as enum ('visible', 'flagged', 'hidden');
