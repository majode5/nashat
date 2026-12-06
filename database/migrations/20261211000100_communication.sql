-- =============================================================================
-- Migration: communication & reviews (Stage 7)
-- Owner   : features/messaging, features/notifications, features/reviews
--
-- 1. Notifications: notify() helper, emitted by triggers on bookings,
--    instructor profiles, courses, refunds, messages and reviews, so every
--    path (parent, instructor, admin, system job) produces the same events.
--    Titles are an Arabic fallback; the app renders from `type` + `data`.
-- 2. Messaging: parents start conversations with approved instructors
--    (optionally about a course); both sides reply. When contact restrictions
--    are on and the instructor takes bookings through the platform, messages
--    with phone numbers, links, e-mails or social apps are HELD (flagged) for an
--    administrator: only the sender and administrators see them until approved.
-- 3. Reviews: a parent reviews a course after a confirmed booking has started
--    (or completed); one review per parent and course, editable; the
--    instructor replies once (editable) and may report a review. Rating caches
--    on courses and instructor profiles follow every change.
-- 4. Moderation: audited admin functions for messages, conversations, reviews.
-- 5. run_notification_jobs(): trial-ending reminders, unanswered-message
--    reminders and cleanup (system scope, called by the cron route).
-- Business errors: P0001 with a stable code, P0002 not found, 42501 forbidden.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------

create or replace function public.notify(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_link text,
  p_data jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  -- clock_timestamp(): several events in one transaction keep their order.
  insert into public.notifications (user_id, type, title, body, link_path, data, created_at)
  select p_user_id, p_type, left(p_title, 200), left(p_body, 1000), p_link, coalesce(p_data, '{}'::jsonb),
         clock_timestamp()
  where p_user_id is not null;
$$;

-- Marks the caller's notifications read (all when p_ids is null). Returns the count.
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  update public.notifications
     set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Bookings → parent / instructor.
create or replace function public.bookings_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  course_title text;
  child_name text;
  data jsonb;
begin
  select c.title into course_title from public.courses c where c.id = new.course_id;
  select ch.first_name into child_name from public.children ch where ch.id = new.child_id;
  data := jsonb_build_object('booking_id', new.id, 'course_id', new.course_id,
                             'course_title', course_title, 'child_name', child_name);

  if tg_op = 'INSERT' then
    if new.status = 'pending' and new.payment_option = 'cash' then
      perform public.notify(new.instructor_id, 'booking.requested', 'طلب تسجيل جديد: ' || course_title,
        child_name, '/dashboard/bookings', data);
    end if;
    return new;
  end if;

  if new.status = old.status then
    return new;
  end if;

  if new.status = 'confirmed' then
    perform public.notify(new.parent_id, 'booking.confirmed', 'تأكّد التسجيل: ' || course_title,
      child_name, '/account/bookings/' || new.id, data);
    -- Online bookings confirm on payment: tell the instructor (cash ones were confirmed by them).
    if new.payment_option <> 'cash' then
      perform public.notify(new.instructor_id, 'booking.paid', 'تسجيل جديد مدفوع: ' || course_title,
        child_name, '/dashboard/bookings?tab=confirmed', data);
    end if;
  elsif new.status = 'rejected' then
    perform public.notify(new.parent_id, 'booking.rejected', 'لم يُقبل طلب التسجيل: ' || course_title,
      new.cancel_reason, '/account/bookings/' || new.id, data);
  elsif new.status = 'canceled' then
    data := data || jsonb_build_object('by', coalesce(new.canceled_by_role::text, 'system'),
                                       'reason', new.cancel_reason);
    if new.canceled_by_role is distinct from 'parent' then
      perform public.notify(new.parent_id, 'booking.canceled', 'أُلغي التسجيل: ' || course_title,
        new.cancel_reason, '/account/bookings/' || new.id, data);
    end if;
    -- The instructor knew about it: a cash request, or a confirmed booking.
    if new.canceled_by_role is distinct from 'instructor'
       and (old.status = 'confirmed' or new.payment_option = 'cash') then
      perform public.notify(new.instructor_id, 'booking.canceled', 'أُلغي تسجيل: ' || course_title,
        child_name, '/dashboard/bookings?tab=closed', data);
    end if;
  elsif new.status = 'completed' then
    perform public.notify(new.parent_id, 'review.invite', 'كيف كانت ' || course_title || '؟',
      'شاركوا تجربتكم بتقييم قصير.', '/account/bookings/' || new.id, data);
  end if;
  return new;
end;
$$;

create trigger bookings_notify after insert or update of status on public.bookings
  for each row execute function public.bookings_notify();

-- Refunds → parent when the money is back.
create or replace function public.refunds_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings%rowtype;
  course_title text;
begin
  if new.status = 'succeeded' and old.status is distinct from 'succeeded' then
    select * into b from public.bookings where id = new.booking_id;
    select c.title into course_title from public.courses c where c.id = b.course_id;
    perform public.notify(b.parent_id, 'refund.completed', 'أُعيد مبلغ إليك: ' || course_title, null,
      '/account/bookings/' || b.id,
      jsonb_build_object('booking_id', b.id, 'course_title', course_title, 'amount_agorot', new.amount_agorot));
  end if;
  return new;
end;
$$;

create trigger refunds_notify after update of status on public.refunds
  for each row execute function public.refunds_notify();

-- Instructor approval decisions → instructor.
create or replace function public.instructor_profiles_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kind text;
begin
  if new.status = old.status then
    return new;
  end if;
  kind := case
    when new.status = 'approved' and old.status = 'suspended' then 'reinstated'
    when new.status = 'approved' then 'approved'
    else new.status::text
  end;
  if kind in ('approved', 'reinstated', 'rejected', 'suspended') then
    perform public.notify(new.user_id, 'instructor.' || kind,
      case kind when 'approved' then 'تم اعتماد حسابك كمدرّب'
                when 'reinstated' then 'أُعيد تفعيل صفحتك'
                when 'rejected' then 'لم يُقبل طلب الانضمام'
                else 'أُوقفت صفحتك مؤقتًا' end,
      new.status_reason, '/dashboard', jsonb_build_object('reason', new.status_reason));
  end if;
  return new;
end;
$$;

create trigger instructor_profiles_notify after update of status on public.instructor_profiles
  for each row execute function public.instructor_profiles_notify();

-- Course moderation outcomes → instructor.
create or replace function public.courses_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kind text;
begin
  if new.status = old.status then
    return new;
  end if;
  kind := case
    when old.status = 'pending_approval' and new.status in ('published', 'full') then 'approved'
    when old.status = 'pending_approval' and new.status = 'draft' then 'returned'
    when old.status = 'suspended' and new.status in ('published', 'full') then 'reinstated'
    when new.status = 'suspended' then 'suspended'
  end;
  if kind is not null then
    perform public.notify(new.instructor_id, 'course.' || kind,
      case kind when 'approved' then 'نُشرت دورتك: '
                when 'returned' then 'أُعيدت دورتك للتعديل: '
                when 'reinstated' then 'أُعيد نشر دورتك: '
                else 'أُوقفت دورتك: ' end || new.title,
      new.status_reason, '/dashboard/courses/' || new.id,
      jsonb_build_object('course_id', new.id, 'course_title', new.title, 'reason', new.status_reason));
  end if;
  return new;
end;
$$;

create trigger courses_notify after update of status on public.courses
  for each row execute function public.courses_notify();

-- -----------------------------------------------------------------------------
-- Messaging
-- -----------------------------------------------------------------------------

-- Held messages are visible only to their sender (and administrators).
drop policy messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.parent_id = (select auth.uid()) or c.instructor_id = (select auth.uid()))
        and (messages.moderation_status = 'visible' or messages.sender_id = (select auth.uid()))
    )
  );

-- Kinds of contact details found in a text: phone, email, link, social.
-- Arabic-Indic digits are normalised and separators between digits ignored.
create or replace function public.detect_contact_details(p_text text)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  t text := lower(translate(coalesce(p_text, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'));
  digits text;
  found text[] := '{}';
begin
  -- Phone numbers are often written with spaces or dashes: 050-123 4567.
  digits := regexp_replace(t, '([0-9])[ \-]+(?=[0-9])', '\1', 'g');
  if digits ~ '(^|[^0-9])(\+?972|0)(5[0-9]{8}|7[0-9]{8}|[2-489][0-9]{7})([^0-9]|$)'
     or digits ~ '[0-9]{10,}' then
    found := array_append(found, 'phone');
  end if;
  if t ~ '[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}' then
    found := array_append(found, 'email');
  end if;
  if t ~ '(https?://|www\.|\m[a-z0-9\-]+\.(com|net|org|co|il|io|me|ly|info|app|link)\M)' then
    found := array_append(found, 'link');
  end if;
  if t ~ '(whats\s?app|wa\.me|telegram|t\.me|instagram|insta\M|facebook|fb\.com|tiktok|snapchat|واتس|وتس|تلغرام|تيليجرام|انستا|إنستا|فيسبوك|فيس بوك|تيك توك|سناب)' then
    found := array_append(found, 'social');
  end if;
  return found;
end;
$$;

-- Inserts a message from the caller into a conversation they belong to.
create or replace function public.post_message(p_conversation_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_role public.user_role := public.current_user_role();
  c public.conversations%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_flags text[] := '{}';
  v_status public.message_moderation_status := 'visible';
  msg_id uuid;
begin
  if me is null or v_role is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select * into c from public.conversations where id = p_conversation_id for update;
  if not found or (c.parent_id <> me and c.instructor_id <> me) then
    raise exception 'conversation_not_found' using errcode = 'P0002';
  end if;
  if c.is_locked then
    raise exception 'conversation_locked' using errcode = 'P0001';
  end if;
  if char_length(v_body) = 0 then
    raise exception 'message_empty' using errcode = 'P0001';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'message_too_long' using errcode = 'P0001';
  end if;
  -- The other side must still be reachable.
  if not exists (select 1 from public.users u where u.id = case when me = c.parent_id then c.instructor_id else c.parent_id end
                   and u.status = 'active' and u.deleted_at is null)
     or (me = c.parent_id and not exists (select 1 from public.instructor_profiles p
                                           where p.user_id = c.instructor_id and p.status = 'approved')) then
    raise exception 'recipient_unavailable' using errcode = 'P0001';
  end if;

  if public.setting_bool('messaging.contact_restrictions_enabled', false)
     and public.instructor_has_booking_addon(c.instructor_id) then
    v_flags := public.detect_contact_details(v_body);
    if cardinality(v_flags) > 0 then
      v_status := 'flagged';
    end if;
  end if;

  insert into public.messages (conversation_id, sender_id, body, moderation_status, flag_reasons)
  values (c.id, me, v_body, v_status, v_flags)
  returning id into msg_id;

  update public.conversations
     set last_message_at = case when v_status = 'visible' then now() else last_message_at end,
         parent_last_read_at = case when me = c.parent_id then now() else parent_last_read_at end,
         instructor_last_read_at = case when me = c.instructor_id then now() else instructor_last_read_at end
   where id = c.id;

  return jsonb_build_object('message_id', msg_id, 'status', v_status, 'flags', to_jsonb(v_flags));
end;
$$;

-- A parent starts (or continues) a conversation with an approved instructor,
-- optionally about one of their courses. Returns the conversation id.
create or replace function public.start_conversation(p_instructor_id uuid, p_course_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  conv_id uuid;
begin
  if public.current_user_role() is distinct from 'parent' then
    raise exception 'parents_only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.public_instructor_profiles p where p.id = p_instructor_id) then
    raise exception 'instructor_not_found' using errcode = 'P0002';
  end if;
  if p_course_id is not null and not exists (
       select 1 from public.courses c
        where c.id = p_course_id and c.instructor_id = p_instructor_id
          and (exists (select 1 from public.public_course_listings l where l.id = c.id)
               or exists (select 1 from public.bookings b where b.course_id = c.id and b.parent_id = me))) then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  select id into conv_id from public.conversations
   where parent_id = me and instructor_id = p_instructor_id and course_id is not distinct from p_course_id;
  if conv_id is null then
    insert into public.conversations (parent_id, instructor_id, course_id)
    values (me, p_instructor_id, p_course_id)
    on conflict on constraint conversations_unique_thread do nothing
    returning id into conv_id;
    if conv_id is null then
      select id into conv_id from public.conversations
       where parent_id = me and instructor_id = p_instructor_id and course_id is not distinct from p_course_id;
    end if;
  end if;

  perform public.post_message(conv_id, p_body);
  return conv_id;
end;
$$;

create or replace function public.send_message(p_conversation_id uuid, p_body text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.post_message(p_conversation_id, p_body);
$$;

-- The caller has read the conversation (also clears its message notifications).
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  update public.conversations
     set parent_last_read_at = case when parent_id = me then now() else parent_last_read_at end,
         instructor_last_read_at = case when instructor_id = me then now() else instructor_last_read_at end
   where id = p_conversation_id and (parent_id = me or instructor_id = me);
  update public.notifications
     set read_at = now()
   where user_id = me and read_at is null and type in ('message.received', 'message.reminder')
     and data ->> 'conversation_id' = p_conversation_id::text;
end;
$$;

-- New visible message (or a held one approved) → the other participant, once
-- per conversation until they read it.
create or replace function public.messages_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.conversations%rowtype;
  recipient uuid;
  sender_name text;
  link text;
begin
  if new.moderation_status <> 'visible'
     or (tg_op = 'UPDATE' and old.moderation_status = 'visible') then
    return new;
  end if;
  select * into c from public.conversations where id = new.conversation_id;
  recipient := case when new.sender_id = c.parent_id then c.instructor_id else c.parent_id end;
  link := case when recipient = c.parent_id then '/account/messages/' else '/dashboard/messages/' end || c.id;
  if exists (select 1 from public.notifications n
              where n.user_id = recipient and n.read_at is null and n.type = 'message.received'
                and n.data ->> 'conversation_id' = c.id::text) then
    return new;
  end if;
  select coalesce(p.display_name, u.full_name) into sender_name
    from public.users u left join public.instructor_profiles p on p.user_id = u.id
   where u.id = new.sender_id;
  perform public.notify(recipient, 'message.received', 'رسالة جديدة من ' || sender_name, left(new.body, 140), link,
    jsonb_build_object('conversation_id', c.id, 'sender_name', sender_name));
  return new;
end;
$$;

create trigger messages_notify after insert or update of moderation_status on public.messages
  for each row execute function public.messages_notify();

-- -----------------------------------------------------------------------------
-- Reviews
-- -----------------------------------------------------------------------------

alter table public.reviews
  add column reported_at timestamptz,
  add column report_reason text check (char_length(report_reason) <= 1000),
  add column moderation_reason text check (char_length(moderation_reason) <= 1000);

create index reviews_reported_idx on public.reviews (reported_at desc) where reported_at is not null;

-- Whether a booking lets its parent review the course: confirmed and started, or completed.
create or replace function public.booking_can_review(p_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    join public.courses c on c.id = b.course_id
    where b.id = p_booking_id
      and (b.status = 'completed' or (b.status = 'confirmed' and c.start_date <= public.today_il()))
  );
$$;

-- Creates or updates the parent's review of the booked course. Returns its id.
create or replace function public.submit_review(p_booking_id uuid, p_rating integer, p_comment text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  b public.bookings%rowtype;
  existing public.reviews%rowtype;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  review_id uuid;
begin
  if public.current_user_role() is distinct from 'parent' then
    raise exception 'parents_only' using errcode = '42501';
  end if;
  select * into b from public.bookings where id = p_booking_id and parent_id = me;
  if not found then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  if not public.booking_can_review(b.id) then
    raise exception 'review_not_allowed' using errcode = 'P0001';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'invalid_rating' using errcode = 'P0001';
  end if;
  if char_length(v_comment) > 2000 then
    raise exception 'comment_too_long' using errcode = 'P0001';
  end if;

  select * into existing from public.reviews where course_id = b.course_id and parent_id = me for update;
  if found then
    if existing.status = 'hidden' then
      raise exception 'review_hidden' using errcode = 'P0001';
    end if;
    update public.reviews set rating = p_rating, comment = v_comment where id = existing.id;
    return existing.id;
  end if;

  insert into public.reviews (course_id, instructor_id, parent_id, booking_id, rating, comment)
  values (b.course_id, b.instructor_id, me, b.id, p_rating, v_comment)
  returning id into review_id;
  return review_id;
end;
$$;

-- The course's instructor replies (empty text removes the reply).
create or replace function public.reply_to_review(p_review_id uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  if char_length(v_reply) > 2000 then
    raise exception 'reply_too_long' using errcode = 'P0001';
  end if;
  update public.reviews
     set instructor_reply = v_reply,
         instructor_replied_at = case when v_reply is null then null else now() end
   where id = p_review_id and instructor_id = auth.uid() and status <> 'hidden';
  if not found then
    raise exception 'review_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- The instructor reports a review to the administrators (it stays visible).
create or replace function public.report_review(p_review_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := public.require_reason(p_reason);
begin
  update public.reviews
     set reported_at = now(), report_reason = reason
   where id = p_review_id and instructor_id = auth.uid() and status = 'published' and reported_at is null;
  if not found then
    raise exception 'review_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Rating caches follow every change of published reviews.
create or replace function public.reviews_refresh_ratings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  course_ids uuid[] := array[]::uuid[];
  instructor_ids uuid[] := array[]::uuid[];
begin
  if tg_op in ('INSERT', 'UPDATE') then
    course_ids := course_ids || new.course_id;
    instructor_ids := instructor_ids || new.instructor_id;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    course_ids := course_ids || old.course_id;
    instructor_ids := instructor_ids || old.instructor_id;
  end if;

  update public.courses c
     set rating_average = coalesce(r.avg_rating, 0), rating_count = coalesce(r.cnt, 0)
    from (select x.id, round(avg(rv.rating), 2) as avg_rating, count(rv.id)::int as cnt
            from (select distinct unnest(course_ids) as id) x
            left join public.reviews rv on rv.course_id = x.id and rv.status = 'published'
           group by x.id) r
   where c.id = r.id
     and (c.rating_average, c.rating_count) is distinct from (coalesce(r.avg_rating, 0), coalesce(r.cnt, 0));

  update public.instructor_profiles p
     set rating_average = coalesce(r.avg_rating, 0), rating_count = coalesce(r.cnt, 0)
    from (select x.id, round(avg(rv.rating), 2) as avg_rating, count(rv.id)::int as cnt
            from (select distinct unnest(instructor_ids) as id) x
            left join public.reviews rv on rv.instructor_id = x.id and rv.status = 'published'
           group by x.id) r
   where p.user_id = r.id
     and (p.rating_average, p.rating_count) is distinct from (coalesce(r.avg_rating, 0), coalesce(r.cnt, 0));
  return null;
end;
$$;

create trigger reviews_refresh_ratings after insert or delete or update of rating, status on public.reviews
  for each row execute function public.reviews_refresh_ratings();

-- New review → instructor; new reply → parent.
create or replace function public.reviews_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  course_title text;
  data jsonb;
begin
  select c.title into course_title from public.courses c where c.id = new.course_id;
  data := jsonb_build_object('review_id', new.id, 'course_id', new.course_id,
                             'course_title', course_title, 'rating', new.rating);
  if tg_op = 'INSERT' then
    perform public.notify(new.instructor_id, 'review.received', 'تقييم جديد لدورة ' || course_title,
      left(new.comment, 140), '/dashboard/reviews', data);
  elsif new.instructor_reply is not null and old.instructor_reply is null then
    perform public.notify(new.parent_id, 'review.replied', 'ردّ المدرّب على تقييمك: ' || course_title,
      left(new.instructor_reply, 140), '/courses/' || new.course_id, data);
  end if;
  return new;
end;
$$;

create trigger reviews_notify after insert or update of instructor_reply on public.reviews
  for each row execute function public.reviews_notify();

-- -----------------------------------------------------------------------------
-- Moderation (administrators; audited)
-- -----------------------------------------------------------------------------

-- approve: a held (flagged) message is delivered; hide: removed from the
-- conversation for the recipient (the sender sees that it was hidden).
create or replace function public.admin_moderate_message(p_message_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  m public.messages%rowtype;
  target public.message_moderation_status;
begin
  select * into m from public.messages where id = p_message_id for update;
  if not found then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;
  if p_action = 'approve' and m.moderation_status = 'flagged' then
    target := 'visible';
  elsif p_action = 'hide' and m.moderation_status in ('flagged', 'visible') then
    target := 'hidden';
  elsif p_action in ('approve', 'hide') then
    raise exception 'invalid_transition:%', m.moderation_status using errcode = 'P0001';
  else
    raise exception 'unknown_action' using errcode = 'P0001';
  end if;

  update public.messages set moderation_status = target, moderated_by = me, moderated_at = now()
   where id = m.id;
  if target = 'visible' then
    update public.conversations set last_message_at = greatest(coalesce(last_message_at, m.created_at), m.created_at)
     where id = m.conversation_id;
  end if;

  perform public.write_audit_change('message.' || case target when 'visible' then 'approved' else 'hidden' end,
    'message', m.id::text,
    jsonb_build_object('moderation_status', m.moderation_status),
    jsonb_build_object('moderation_status', target),
    jsonb_build_object('conversation_id', m.conversation_id, 'flags', to_jsonb(m.flag_reasons),
                       'reason', nullif(btrim(coalesce(p_reason, '')), '')));
end;
$$;

-- A locked conversation accepts no new messages.
create or replace function public.admin_set_conversation_lock(p_conversation_id uuid, p_locked boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  was boolean;
  reason text;
begin
  select is_locked into was from public.conversations where id = p_conversation_id for update;
  if not found then
    raise exception 'conversation_not_found' using errcode = 'P0002';
  end if;
  if was = p_locked then
    raise exception 'invalid_transition:%', case when was then 'locked' else 'open' end using errcode = 'P0001';
  end if;
  if p_locked then
    reason := public.require_reason(p_reason);
  end if;
  update public.conversations set is_locked = p_locked where id = p_conversation_id;
  perform public.write_audit_change(case when p_locked then 'conversation.locked' else 'conversation.unlocked' end,
    'conversation', p_conversation_id::text,
    jsonb_build_object('is_locked', was), jsonb_build_object('is_locked', p_locked),
    jsonb_build_object('reason', reason));
end;
$$;

-- hide (reason required) | publish (restore a hidden review) | dismiss (clear a report).
create or replace function public.admin_moderate_review(p_review_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.assert_admin();
  r public.reviews%rowtype;
  reason text;
begin
  select * into r from public.reviews where id = p_review_id for update;
  if not found then
    raise exception 'review_not_found' using errcode = 'P0002';
  end if;
  if p_action = 'hide' then
    if r.status = 'hidden' then
      raise exception 'invalid_transition:%', r.status using errcode = 'P0001';
    end if;
    reason := public.require_reason(p_reason);
    update public.reviews
       set status = 'hidden', moderation_reason = reason, reported_at = null, moderated_by = me, moderated_at = now()
     where id = r.id;
  elsif p_action = 'publish' then
    if r.status = 'published' then
      raise exception 'invalid_transition:%', r.status using errcode = 'P0001';
    end if;
    update public.reviews
       set status = 'published', moderation_reason = null, reported_at = null, moderated_by = me, moderated_at = now()
     where id = r.id;
  elsif p_action = 'dismiss' then
    if r.reported_at is null then
      raise exception 'invalid_transition:not_reported' using errcode = 'P0001';
    end if;
    update public.reviews set reported_at = null, moderated_by = me, moderated_at = now() where id = r.id;
  else
    raise exception 'unknown_action' using errcode = 'P0001';
  end if;

  perform public.write_audit_change('review.' || case p_action when 'hide' then 'hidden'
                                                              when 'publish' then 'published'
                                                              else 'report_dismissed' end,
    'review', r.id::text,
    jsonb_build_object('status', r.status, 'reported', r.reported_at is not null),
    jsonb_build_object('status', case p_action when 'hide' then 'hidden' when 'publish' then 'published'
                                               else r.status::text end, 'reported', false),
    jsonb_build_object('reason', reason, 'report_reason', r.report_reason));
end;
$$;

-- -----------------------------------------------------------------------------
-- Scheduled notification jobs (system scope)
-- -----------------------------------------------------------------------------
create or replace function public.run_notification_jobs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  thresholds integer[];
  reminder_hours integer := public.setting_int('messaging.response_reminder_hours', 24);
  trial_sent integer := 0;
  reply_sent integer := 0;
  removed integer := 0;
  r record;
begin
  select coalesce(array_agg(x::integer order by x::integer), '{}')
    into thresholds
    from public.platform_settings s, jsonb_array_elements_text(s.value) x
   where s.key = 'trial.reminder_days_before_end' and jsonb_typeof(s.value) = 'array';

  -- Trial ending: the smallest threshold reached, once per subscription and threshold.
  for r in
    select s.id, s.instructor_id, s.trial_ends_at, t.days
      from public.instructor_subscriptions s
      cross join lateral (
        select min(d) as days from unnest(thresholds) d
         where s.trial_ends_at <= now() + make_interval(days => d)
      ) t
     where s.status = 'trialing' and s.trial_ends_at > now() and t.days is not null
       and not exists (select 1 from public.notifications n
                        where n.user_id = s.instructor_id and n.type = 'trial.ending'
                          and n.data ->> 'subscription_id' = s.id::text
                          and (n.data ->> 'days')::integer = t.days)
  loop
    perform public.notify(r.instructor_id, 'trial.ending', 'الفترة التجريبية تنتهي قريبًا',
      'اختر باقة لتبقى دوراتك منشورة.', '/dashboard/subscription',
      jsonb_build_object('subscription_id', r.id, 'days', r.days, 'trial_ends_at', r.trial_ends_at));
    trial_sent := trial_sent + 1;
  end loop;

  -- Unanswered parent messages: one reminder per message.
  for r in
    select c.id as conversation_id, c.instructor_id, m.id as message_id
      from public.conversations c
      cross join lateral (
        select mm.id, mm.sender_id, mm.created_at from public.messages mm
         where mm.conversation_id = c.id and mm.moderation_status = 'visible'
         order by mm.created_at desc limit 1
      ) m
     where not c.is_locked
       and m.sender_id = c.parent_id
       and m.created_at <= now() - make_interval(hours => reminder_hours)
       and m.created_at > now() - interval '14 days'
       and not exists (select 1 from public.notifications n
                        where n.user_id = c.instructor_id and n.type = 'message.reminder'
                          and n.data ->> 'message_id' = m.id::text)
  loop
    perform public.notify(r.instructor_id, 'message.reminder', 'رسالة بانتظار ردّك',
      null, '/dashboard/messages/' || r.conversation_id,
      jsonb_build_object('conversation_id', r.conversation_id, 'message_id', r.message_id, 'hours', reminder_hours));
    reply_sent := reply_sent + 1;
  end loop;

  delete from public.notifications where read_at is not null and read_at < now() - interval '180 days';
  get diagnostics removed = row_count;

  return jsonb_build_object('trial_reminders', trial_sent, 'reply_reminders', reply_sent,
                            'notifications_removed', removed);
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke execute on function
  public.notify(uuid, text, text, text, text, jsonb),
  public.post_message(uuid, text),
  public.detect_contact_details(text),
  public.bookings_notify(), public.refunds_notify(), public.instructor_profiles_notify(),
  public.courses_notify(), public.messages_notify(), public.reviews_notify(), public.reviews_refresh_ratings(),
  public.run_notification_jobs()
  from public, anon, authenticated;

grant execute on function
  public.mark_notifications_read(uuid[]),
  public.start_conversation(uuid, uuid, text),
  public.send_message(uuid, text),
  public.mark_conversation_read(uuid),
  public.booking_can_review(uuid),
  public.submit_review(uuid, integer, text),
  public.reply_to_review(uuid, text),
  public.report_review(uuid, text),
  public.admin_moderate_message(uuid, text, text),
  public.admin_set_conversation_lock(uuid, boolean, text),
  public.admin_moderate_review(uuid, text, text)
  to authenticated;
