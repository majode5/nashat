-- =============================================================================
-- Seed: reference data (REAL production configuration — not demonstration data)
-- Idempotent: existing rows are left untouched so administrator edits made in
-- the dashboard are never overwritten by re-running this file.
-- Demonstration data lives separately in database/seeds/demo/ (Stage 2).
-- =============================================================================

begin;

-- Regions & initial locations --------------------------------------------------
insert into public.regions (slug, name, sort_order) values
  ('triangle', '{"ar": "المثلث"}', 1)
on conflict (slug) do nothing;

insert into public.locations (region_id, slug, name, sort_order)
select r.id, v.slug, v.name::jsonb, v.sort_order
from public.regions r
cross join (values
  ('baqa-al-gharbiyye', '{"ar": "باقة الغربية"}', 1),
  ('jatt',              '{"ar": "جت"}',           2),
  ('zemer',             '{"ar": "زيمر"}',         3)
) as v(slug, name, sort_order)
where r.slug = 'triangle'
on conflict (slug) do nothing;

-- Activity categories (icon keys: src/features/categories/domain/category-icons.ts)
insert into public.categories (slug, name, icon, sort_order) values
  ('swimming',              '{"ar": "سباحة"}',            'waves',           1),
  ('football',              '{"ar": "كرة القدم"}',        'goal',            2),
  ('basketball',            '{"ar": "كرة السلة"}',        'basketball',      3),
  ('gymnastics',            '{"ar": "جمباز"}',            'person-standing', 4),
  ('martial-arts',          '{"ar": "فنون قتالية"}',      'hand-fist',       5),
  ('drawing-arts',          '{"ar": "رسم وفنون"}',        'palette',         6),
  ('music',                 '{"ar": "موسيقى"}',           'music',           7),
  ('ballet',                '{"ar": "باليه"}',            'feather',         8),
  ('dabke-dance',           '{"ar": "دبكة ورقص"}',        'footprints',      9),
  ('chess',                 '{"ar": "شطرنج"}',            'chess-king',      10),
  ('horse-riding',          '{"ar": "ركوب الخيل"}',       'chess-knight',    11),
  ('languages',             '{"ar": "لغات"}',             'languages',       12),
  ('mathematics',           '{"ar": "رياضيات"}',          'calculator',      13),
  ('programming-robotics',  '{"ar": "برمجة وروبوتات"}',   'bot',             14),
  ('school-preparation',    '{"ar": "تحضير للمدرسة"}',    'backpack',        15),
  ('educational-workshops', '{"ar": "ورشات تعليمية"}',    'lightbulb',       16)
on conflict (slug) do nothing;

-- Subscription plans (prices in agorot: 1000 = ₪10) ---------------------------
insert into public.subscription_plans (code, name, description, max_active_courses, monthly_price_agorot, sort_order) values
  ('basic',     '{"ar": "أساسي"}',     '{"ar": "دورة واحدة فعّالة"}',       1,    1000, 1),
  ('standard',  '{"ar": "قياسي"}',     '{"ar": "حتى 5 دورات فعّالة"}',      5,    2000, 2),
  ('unlimited', '{"ar": "غير محدود"}', '{"ar": "عدد غير محدود من الدورات"}', null, 3000, 3)
on conflict (code) do nothing;

insert into public.subscription_addons (code, name, description, monthly_price_agorot) values
  ('booking_payments', '{"ar": "الحجز والدفع"}', '{"ar": "نظام تسجيل ودفع إلكتروني متكامل لدوراتك"}', 2000)
on conflict (code) do nothing;

-- Platform settings (validated by src/config/platform-settings.ts) -------------
insert into public.platform_settings (key, value, description, is_public) values
  ('billing.commission_rate_bps', '1000',
   'Booking commission in basis points of the full course price (1000 = 10%).', true),
  ('trial.enabled', 'true',
   'Whether new instructors receive a free trial.', true),
  ('trial.duration_months', '6',
   'Length of the free trial in months.', true),
  ('trial.reminder_days_before_end', '[30, 7, 1]',
   'Days before trial end on which instructors are notified.', false),
  ('billing.reverse_commission_on_cancel', 'true',
   'Whether the commission of a confirmed booking is reversed when the booking is canceled.', false),
  ('bookings.payment_hold_minutes', '30',
   'Minutes a seat is held for an online booking that has not been paid yet.', true),
  ('courses.require_admin_approval', 'true',
   'Whether newly submitted courses need administrator approval before publication.', true),
  ('messaging.contact_restrictions_enabled', 'false',
   'Flag external phone numbers/links in messages for booking-enabled instructors.', false),
  ('messaging.response_reminder_hours', '24',
   'Remind instructors about unanswered parent messages after this many hours.', false)
on conflict (key) do nothing;

commit;
