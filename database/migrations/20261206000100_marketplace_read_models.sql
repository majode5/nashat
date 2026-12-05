-- =============================================================================
-- Migration: marketplace read models (Stage 2)
-- Owner   : features/search, features/courses, features/instructors, features/reviews
--
-- Public, read-only views that encode the marketplace visibility rules in ONE
-- place. They run with the view owner's rights (security_invoker = false), so
-- they can join private tables (users) while exposing only safe columns. Every
-- visibility rule lives in the WHERE clauses below:
--   * course status is 'published' or 'full' AND end_date has not passed
--     (expired courses disappear from search immediately, even before the
--     scheduled status job runs);
--   * the instructor is approved and their account is active;
--   * the category and location are active.
-- =============================================================================

-- Today's date in Israel (courses end at the end of their local end date).
create or replace function public.today_il()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Jerusalem')::date;
$$;

-- Arabic-aware search normalisation: unifies alef/hamza forms, taa marbuta,
-- alef maqsura and hamza carriers, removes diacritics (tashkeel) and tatweel,
-- lower-cases Latin text and collapses whitespace. "أكاديمية" matches "اكاديميه".
create or replace function public.normalize_arabic(value text)
returns text
language sql
immutable
parallel safe
as $$
  select regexp_replace(
           translate(
             regexp_replace(lower(coalesce(value, '')), '[' || chr(1611) || '-' || chr(1618) || chr(1600) || ']', '', 'g'),
             'أإآٱىةؤئ',
             'اااايهوي'
           ),
           '\s+', ' ', 'g'
         );
$$;

comment on function public.normalize_arabic(text) is
  'Normalises Arabic text for accent/letter-form-insensitive search.';

-- -----------------------------------------------------------------------------
-- Publicly listed courses (one row per course, ready for cards and details).
-- -----------------------------------------------------------------------------
create or replace view public.public_course_listings
with (security_invoker = false, security_barrier = true)
as
select
  c.id,
  c.title,
  c.summary,
  c.description,
  c.venue_name,
  c.venue_address,
  c.min_age,
  c.max_age,
  c.price_agorot,
  c.currency,
  c.start_date,
  c.end_date,
  c.sessions_count,
  c.capacity,
  c.reserved_seats,
  greatest(c.capacity - c.reserved_seats, 0)::int as seats_left,
  c.status,
  c.cover_image_path,
  c.booking_enabled,
  c.published_at,
  c.created_at,
  cat.id as category_id,
  cat.slug as category_slug,
  cat.name as category_name,
  cat.icon as category_icon,
  loc.id as location_id,
  loc.slug as location_slug,
  loc.name as location_name,
  ip.user_id as instructor_id,
  ip.slug as instructor_slug,
  ip.display_name as instructor_name,
  ip.kind as instructor_kind,
  ip.avatar_path as instructor_avatar_path,
  ip.rating_average as instructor_rating_average,
  ip.rating_count as instructor_rating_count,
  coalesce(sched.slots, '[]'::jsonb) as weekly_schedule,
  coalesce(sched.days, '{}'::smallint[]) as schedule_days,
  public.normalize_arabic(concat_ws(' ', c.title, c.summary, c.description, ip.display_name,
                                    cat.name ->> 'ar', loc.name ->> 'ar', c.venue_name)) as search_text,
  u.is_demo
from public.courses c
join public.instructor_profiles ip on ip.user_id = c.instructor_id and ip.status = 'approved'
join public.users u on u.id = ip.user_id and u.status = 'active' and u.deleted_at is null
join public.categories cat on cat.id = c.category_id and cat.is_active
join public.locations loc on loc.id = c.location_id and loc.is_active
left join lateral (
  select
    jsonb_agg(
      jsonb_build_object('day', s.day_of_week, 'start', to_char(s.start_time, 'HH24:MI'), 'end', to_char(s.end_time, 'HH24:MI'))
      order by s.day_of_week, s.start_time
    ) as slots,
    array_agg(distinct s.day_of_week order by s.day_of_week) as days
  from public.course_schedules s
  where s.course_id = c.id
) sched on true
where c.status in ('published', 'full')
  and c.end_date >= public.today_il();

comment on view public.public_course_listings is
  'Marketplace-visible courses with category, location, instructor and weekly schedule. Visibility rules live here.';

-- -----------------------------------------------------------------------------
-- Approved instructor profiles. Contact details only when the instructor allows it.
-- -----------------------------------------------------------------------------
create or replace view public.public_instructor_profiles
with (security_invoker = false, security_barrier = true)
as
select
  ip.user_id as id,
  ip.slug,
  ip.kind,
  ip.display_name,
  ip.headline,
  ip.bio,
  ip.avatar_path,
  ip.cover_path,
  ip.years_experience,
  ip.rating_average,
  ip.rating_count,
  ip.show_contact_info,
  case when ip.show_contact_info then ip.public_phone end as public_phone,
  case when ip.show_contact_info then ip.public_whatsapp end as public_whatsapp,
  case when ip.show_contact_info then ip.public_email end as public_email,
  case when ip.show_contact_info then ip.website_url end as website_url,
  loc.slug as location_slug,
  loc.name as location_name,
  ip.created_at,
  u.is_demo
from public.instructor_profiles ip
join public.users u on u.id = ip.user_id and u.status = 'active' and u.deleted_at is null
left join public.locations loc on loc.id = ip.location_id
where ip.status = 'approved';

comment on view public.public_instructor_profiles is
  'Approved instructors; contact columns are NULL unless show_contact_info is true.';

-- -----------------------------------------------------------------------------
-- Published reviews of approved instructors. Reviewer shown as first name +
-- initial of the last name only (privacy).
-- -----------------------------------------------------------------------------
create or replace view public.public_reviews
with (security_invoker = false, security_barrier = true)
as
select
  r.id,
  r.course_id,
  c.title as course_title,
  r.instructor_id,
  r.rating,
  r.comment,
  r.instructor_reply,
  r.instructor_replied_at,
  (r.booking_id is not null) as is_verified_booking,
  -- First name + initial of the LAST name ("نور الهدى عيسى" → "نور ع.").
  case when array_length(nm.parts, 1) > 1
       then nm.parts[1] || ' ' || left(nm.parts[array_length(nm.parts, 1)], 1) || '.'
       else nm.parts[1]
  end as reviewer_display_name,
  r.created_at,
  iu.is_demo
from public.reviews r
join public.courses c on c.id = r.course_id
join public.instructor_profiles ip on ip.user_id = r.instructor_id and ip.status = 'approved'
join public.users iu on iu.id = ip.user_id and iu.status = 'active' and iu.deleted_at is null
join public.users pu on pu.id = r.parent_id
cross join lateral (select regexp_split_to_array(btrim(pu.full_name), '\s+') as parts) nm
where r.status = 'published';

comment on view public.public_reviews is 'Published reviews with a privacy-preserving reviewer name.';

grant select on public.public_course_listings, public.public_instructor_profiles, public.public_reviews
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Course view counter (feeds instructor statistics in Stage 4).
-- Only counts views of publicly listed courses; one call = one view.
-- -----------------------------------------------------------------------------
create or replace function public.record_course_view(target_course_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.public_course_listings l where l.id = target_course_id) then
    return;
  end if;

  insert into public.course_daily_stats (course_id, stat_date, views)
  values (target_course_id, public.today_il(), 1)
  on conflict (course_id, stat_date) do update set views = public.course_daily_stats.views + 1;

  update public.courses set view_count = view_count + 1 where id = target_course_id;
end;
$$;

revoke all on function public.record_course_view(uuid) from public;
grant execute on function public.record_course_view(uuid) to anon, authenticated;
