-- =============================================================================
-- Migration: conversations, messages, reviews, notifications
-- Owner   : features/messaging, features/reviews, features/notifications
-- =============================================================================

create table public.conversations (
  id                       uuid primary key default gen_random_uuid(),
  parent_id                uuid not null references public.parent_profiles (user_id) on delete restrict,
  instructor_id            uuid not null references public.instructor_profiles (user_id) on delete restrict,
  -- Optional: a course-specific question thread.
  course_id                uuid references public.courses (id) on delete set null,
  parent_last_read_at      timestamptz,
  instructor_last_read_at  timestamptz,
  last_message_at          timestamptz,
  -- Set by administrators during moderation; locked threads accept no new messages.
  is_locked                boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint conversations_unique_thread unique nulls not distinct (parent_id, instructor_id, course_id)
);

create index conversations_parent_idx on public.conversations (parent_id, last_message_at desc nulls last);
create index conversations_instructor_idx on public.conversations (instructor_id, last_message_at desc nulls last);

create trigger conversations_set_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();

create table public.messages (
  id                 uuid primary key default gen_random_uuid(),
  conversation_id    uuid not null references public.conversations (id) on delete cascade,
  sender_id          uuid not null references public.users (id) on delete restrict,
  body               text not null check (char_length(btrim(body)) between 1 and 4000),
  moderation_status  public.message_moderation_status not null default 'visible',
  -- Automatic flags, e.g. {external_phone, external_link} when contact restrictions are enabled.
  flag_reasons       text[] not null default '{}',
  moderated_by       uuid references public.users (id) on delete set null,
  moderated_at       timestamptz,
  created_at         timestamptz not null default now()
);

create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_flagged_idx on public.messages (created_at desc) where moderation_status = 'flagged';

create table public.reviews (
  id                     uuid primary key default gen_random_uuid(),
  course_id              uuid not null references public.courses (id) on delete restrict,
  instructor_id          uuid not null references public.instructor_profiles (user_id) on delete restrict,
  parent_id              uuid not null references public.parent_profiles (user_id) on delete restrict,
  -- Set when the review comes from a platform booking ("verified" review).
  booking_id             uuid unique references public.bookings (id) on delete set null,
  rating                 smallint not null check (rating between 1 and 5),
  comment                text check (char_length(comment) <= 2000),
  status                 public.review_status not null default 'published',
  instructor_reply       text check (char_length(instructor_reply) <= 2000),
  instructor_replied_at  timestamptz,
  moderated_by           uuid references public.users (id) on delete set null,
  moderated_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint reviews_one_per_parent_course unique (course_id, parent_id)
);

create index reviews_course_idx on public.reviews (course_id, created_at desc) where status = 'published';
create index reviews_instructor_idx on public.reviews (instructor_id) where status = 'published';

create trigger reviews_set_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  -- Open-ended type key, e.g. 'booking.confirmed', 'trial.expiring'.
  type        text not null check (type ~ '^[a-z][a-z_]*(\.[a-z][a-z_]*)+$'),
  title       text not null check (char_length(title) <= 200),
  body        text check (char_length(body) <= 1000),
  -- In-app relative path only (prevents open redirects).
  link_path   text check (link_path is null or link_path ~ '^/[^/]'),
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
