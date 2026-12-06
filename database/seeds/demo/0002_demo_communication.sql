-- =============================================================================
-- DEMONSTRATION DATA — FICTIONAL. NEVER LOAD INTO PRODUCTION.
-- Stage 7: conversations between demo parents and instructors, one message
-- held for moderation (it contains a phone number), one review reported by
-- its instructor, and a finished course that parent 206 has not reviewed yet. Idempotent; removed by purge_demo_data.sql.
-- Requires: 0001_demo_data.sql.
-- =============================================================================

begin;

create or replace function pg_temp.demo_id(n integer) returns uuid language sql immutable as $$
  select ('d0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into public.conversations (id, parent_id, instructor_id, course_id, parent_last_read_at,
                                  instructor_last_read_at, last_message_at, created_at)
values
  -- A course question, answered; the parent's follow-up is still unread by the instructor.
  (pg_temp.demo_id(5001), pg_temp.demo_id(206), pg_temp.demo_id(101), pg_temp.demo_id(1001),
   now() - interval '1 day', now() - interval '2 days', now() - interval '3 hours', now() - interval '3 days'),
  -- A general question nobody answered yet (the reminder job notifies the instructor).
  (pg_temp.demo_id(5002), pg_temp.demo_id(201), pg_temp.demo_id(106), null,
   now() - interval '30 hours', null, now() - interval '30 hours', now() - interval '30 hours'),
  -- The instructor tried to move the conversation to the phone: held for moderation.
  (pg_temp.demo_id(5003), pg_temp.demo_id(203), pg_temp.demo_id(101), pg_temp.demo_id(1002),
   now() - interval '5 hours', now() - interval '4 hours', now() - interval '5 hours', now() - interval '6 hours')
on conflict (id) do nothing;

insert into public.messages (id, conversation_id, sender_id, body, moderation_status, flag_reasons, created_at)
values
  (pg_temp.demo_id(6001), pg_temp.demo_id(5001), pg_temp.demo_id(206),
   'مرحبًا، ابني زين عمره 8 سنوات ولا يعرف السباحة أبدًا. هل الدورة مناسبة له؟', 'visible', '{}',
   now() - interval '3 days'),
  (pg_temp.demo_id(6002), pg_temp.demo_id(5001), pg_temp.demo_id(101),
   'أهلًا! نعم، الدورة مخصّصة للمبتدئين تمامًا، ونبدأ بالتعوّد على الماء. المجموعات صغيرة والمدرّب داخل الماء مع الأطفال.',
   'visible', '{}', now() - interval '2 days'),
  (pg_temp.demo_id(6003), pg_temp.demo_id(5001), pg_temp.demo_id(206),
   'ممتاز، شكرًا. هل يحتاج إلى نظارات سباحة خاصة؟', 'visible', '{}', now() - interval '3 hours'),
  (pg_temp.demo_id(6004), pg_temp.demo_id(5002), pg_temp.demo_id(201),
   'مساء الخير، هل تخططون لمخيم صيفي هذه السنة؟ ابنتي مهتمة بالروبوتات.', 'visible', '{}',
   now() - interval '30 hours'),
  (pg_temp.demo_id(6005), pg_temp.demo_id(5003), pg_temp.demo_id(203),
   'هل يمكن التسجيل لأخوين معًا مع خصم؟', 'visible', '{}', now() - interval '5 hours'),
  (pg_temp.demo_id(6006), pg_temp.demo_id(5003), pg_temp.demo_id(101),
   'أكيد، كلّميني على 050-765-4321 ونرتّب الأمر مباشرة بدون المنصة.', 'flagged', '{phone}',
   now() - interval '4 hours')
on conflict (id) do nothing;

-- A review reported by the instructor (it stays published until an administrator decides).
update public.reviews r
   set reported_at = now() - interval '1 day',
       report_reason = 'الملاحظة عن موقف السيارات لا تخص الدورة نفسها.'
 where r.course_id = pg_temp.demo_id(1002) and r.parent_id = pg_temp.demo_id(205)
   and r.reported_at is null and r.status = 'published'
   and not exists (select 1 from public.audit_logs a where a.entity_type = 'review' and a.entity_id = r.id::text);

-- A finished course (1034) that parent 206 can still review, with its invitation.
insert into public.bookings (
  id, course_id, parent_id, child_id, status, payment_status, payment_option,
  course_price_agorot, commission_rate_bps, commission_agorot, amount_online_agorot, amount_offline_agorot,
  confirmed_at, completed_at, created_at
)
select pg_temp.demo_id(7001), c.id, ch.parent_id, ch.id, 'completed', 'paid', 'cash',
       c.price_agorot, 1000, round(c.price_agorot * 0.1)::int, 0, c.price_agorot,
       now() - interval '120 days', now() - interval '20 days', now() - interval '125 days'
from public.courses c
join public.children ch on ch.id = pg_temp.demo_id(310)
where c.id = pg_temp.demo_id(1034)
  and not exists (select 1 from public.bookings b where b.course_id = c.id and b.child_id = ch.id);

select public.notify(b.parent_id, 'review.invite', 'كيف كانت ' || c.title || '؟', 'شاركوا تجربتكم بتقييم قصير.',
                     '/account/bookings/' || b.id,
                     jsonb_build_object('booking_id', b.id, 'course_id', c.id, 'course_title', c.title))
from public.bookings b
join public.courses c on c.id = b.course_id
where b.id = pg_temp.demo_id(7001)
  and not exists (select 1 from public.notifications n
                   where n.user_id = b.parent_id and n.type = 'review.invite' and n.link_path = '/account/bookings/' || b.id);

commit;
