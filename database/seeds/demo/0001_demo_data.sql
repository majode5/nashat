-- =============================================================================
-- DEMONSTRATION DATA — FICTIONAL. NEVER LOAD INTO PRODUCTION.
-- -----------------------------------------------------------------------------
-- All people, phone numbers, e-mails and reviews below are invented.
-- Every demo account has users.is_demo = true and an @demo.nashat.invalid e-mail
-- (".invalid" is a reserved, undeliverable domain). Remove everything with
-- database/seeds/demo/purge_demo_data.sql — the schema is not affected.
-- Dates are relative to the day the seed runs, so courses stay current;
-- re-run purge + seed to refresh them.
-- Requires: migrations + database/seeds/0001_reference_data.sql.
-- =============================================================================

begin;

-- Deterministic demo ids: d0000000-0000-4000-8000-<12-digit number>
create function pg_temp.demo_id(n integer) returns uuid language sql immutable as $$
  select ('d0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

-- -----------------------------------------------------------------------------
-- Accounts (auth.users → public.users)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.demo_id(n), 'demo-' || n || '@demo.nashat.invalid'
from unnest(array[100,101,102,103,104,105,106,107,108,109,110,111,112,201,202,203,204,205,206]) as n
on conflict (id) do nothing;

-- Demo sign-in for the LOCAL development auth provider: every demo account's
-- password is «demo-1234» (scrypt hash below). Supabase Auth ignores this
-- format, so demo accounts cannot sign in on a real Supabase project.
update auth.users
set encrypted_password = 'scrypt$16384$8$1$SnGEiupaGPfAuwHnjgmbHA$b3oiKOIYc6kMEOEPOc41jJGA7CWHcWALTf9PbwrM06c',
    email_confirmed_at = coalesce(email_confirmed_at, now())
where email like 'demo-%@demo.nashat.invalid';

insert into public.users (id, role, full_name, email, is_demo)
select pg_temp.demo_id(v.n), v.role::public.user_role, v.full_name, 'demo-' || v.n || '@demo.nashat.invalid', true
from (values
  (100, 'admin', 'مدير المنصة التجريبي'),
  (101, 'instructor', 'وسيم دراوشة'),
  (102, 'instructor', 'نبيل كيوان'),
  (103, 'instructor', 'سارة عودة'),
  (104, 'instructor', 'فادي منصور'),
  (105, 'instructor', 'ليلى حسن'),
  (106, 'instructor', 'مجد شاهين'),
  (107, 'instructor', 'يوسف عمر'),
  (108, 'instructor', 'رامي ناصر'),
  (109, 'instructor', 'طارق زيدان'),
  (110, 'instructor', 'هبة سليمان'),
  (111, 'instructor', 'جميل عرفات'),
  (112, 'instructor', 'أنس جابر'),
  (201, 'parent', 'منى عثمان'),
  (202, 'parent', 'خالد يونس'),
  (203, 'parent', 'ريم سعيد'),
  (204, 'parent', 'محمد زيد'),
  (205, 'parent', 'نور الهدى عيسى'),
  (206, 'parent', 'سامر بكر')
) as v(n, role, full_name)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Instructor profiles (112 stays pending: its course must NOT be public)
-- -----------------------------------------------------------------------------
insert into public.instructor_profiles (
  user_id, kind, display_name, slug, headline, bio, location_id, years_experience,
  public_phone, public_whatsapp, public_email, show_contact_info, status, approved_at
)
select
  pg_temp.demo_id(v.n), v.kind::public.instructor_kind, v.display_name, v.slug, v.headline, v.bio,
  l.id, v.years, v.phone, v.whatsapp, 'demo-' || v.n || '@demo.nashat.invalid', v.show_contact,
  v.status::public.instructor_status, case when v.status = 'approved' then now() - interval '60 days' end
from (values
  (101, 'center', 'مركز الموج للسباحة', 'al-mawj-swimming', 'baqa-al-gharbiyye', 12,
   'دورات سباحة آمنة للأطفال بإشراف مدربين معتمدين',
   'مركز متخصص في تعليم السباحة للأطفال منذ أكثر من عشر سنوات. نعمل في مجموعات صغيرة داخل مسبح مُدفأ، ويرافق كل مجموعة مدرّبان معتمدان ومنقذ.',
   '+972500000101', '+972500000101', true, 'approved'),
  (102, 'center', 'أكاديمية النجوم الرياضية', 'nujoom-sports-academy', 'baqa-al-gharbiyye', 8,
   'كرة قدم وكرة سلة للأولاد والبنات',
   'أكاديمية رياضية تهتم بتنمية المهارات الحركية وروح الفريق. ملاعب معشّبة وصالة مغلقة، ومدربون حاصلون على شهادات تدريب.',
   '+972500000102', '+972500000102', true, 'approved'),
  (103, 'individual', 'سارة عودة', 'sara-odeh', 'baqa-al-gharbiyye', 9,
   'فنانة تشكيلية ومدرّبة رسم للأطفال',
   'خرّيجة فنون تشكيلية، أعلّم الرسم والتلوين للأطفال بأسلوب ممتع يشجّع الخيال والثقة بالنفس. الأدوات كلها مشمولة بالسعر.',
   '+972500000103', '+972500000103', true, 'approved'),
  (104, 'center', 'نادي الفرسان للفروسية', 'fursan-equestrian', 'jatt', 15,
   'تعليم ركوب الخيل في بيئة آمنة',
   'نادٍ عائلي للفروسية يضم خيولًا هادئة مدرّبة للتعامل مع الأطفال. كل الدروس مع خوذ وسترات حماية ومدرّب مرافق.',
   '+972500000104', '+972500000104', true, 'approved'),
  (105, 'individual', 'ليلى حسن', 'layla-hassan', 'jatt', 11,
   'مدرّبة باليه ورقص إيقاعي',
   'راقصة باليه سابقة ومدرّبة معتمدة. أركّز على الوضعية الصحيحة والمرونة والثقة على المسرح، مع عرض ختامي للأهل في نهاية كل دورة.',
   '+972500000105', null, true, 'approved'),
  (106, 'center', 'مركز ذكاء للعلوم والروبوتات', 'thakaa-robotics', 'jatt', 6,
   'برمجة وروبوتات ورياضيات بطريقة عملية',
   'مركز تعليمي للعلوم والتكنولوجيا. يتعلّم الأطفال التفكير المنطقي وحل المشكلات من خلال بناء الروبوتات والبرمجة.',
   '+972500000106', '+972500000106', true, 'approved'),
  (107, 'individual', 'يوسف عمر', 'yousef-omar', 'jatt', 14,
   'مدرّب شطرنج ومعلّم رياضيات',
   'لاعب شطرنج مصنّف ومعلّم رياضيات. أدرّب الأطفال على التركيز والتخطيط، وأحضّر المتقدمين للمشاركة في البطولات المحلية.',
   '+972500000107', '+972500000107', true, 'approved'),
  (108, 'individual', 'رامي ناصر', 'rami-nasser', 'zemer', 10,
   'مدرّب كاراتيه وجمباز — حزام أسود',
   'مدرّب كاراتيه حاصل على الحزام الأسود ومدرّب جمباز. التدريب يعزّز الانضباط واللياقة واحترام الآخرين.',
   '+972500000108', null, true, 'approved'),
  (109, 'center', 'مركز إيقاع للموسيقى', 'eqaa-music', 'zemer', 7,
   'تعليم العود والبيانو والغناء',
   'مركز موسيقي يقدّم دروسًا فردية وجماعية على أيدي موسيقيين محترفين، مع حفلة طلابية في نهاية كل فصل.',
   null, null, false, 'approved'),
  (110, 'individual', 'هبة سليمان', 'heba-suleiman', 'zemer', 13,
   'معلّمة لغات وتحضير للمدرسة',
   'معلّمة لغة إنجليزية وعبرية ومرشدة تربوية. أحضّر أطفال الروضة للصف الأول وأعلّم اللغات بالمحادثة واللعب.',
   '+972500000110', '+972500000110', true, 'approved'),
  (111, 'center', 'فرقة التراث للدبكة', 'turath-dabke', 'zemer', 20,
   'دبكة فلكلورية وعروض تراثية',
   'فرقة فنون شعبية تعلّم الدبكة الفلسطينية للأجيال الصغيرة وتشارك في المهرجانات والأعراس والمناسبات.',
   '+972500000111', '+972500000111', true, 'approved'),
  (112, 'individual', 'أنس جابر', 'anas-jaber', 'baqa-al-gharbiyye', 3,
   'رسم بالألوان المائية', 'طلب انضمام قيد المراجعة.',
   '+972500000112', null, true, 'pending')
) as v(n, kind, display_name, slug, city, years, headline, bio, phone, whatsapp, show_contact, status)
join public.locations l on l.slug = v.city
on conflict (user_id) do nothing;

-- -----------------------------------------------------------------------------
-- Parents and children (first name + birth date only — data minimisation)
-- -----------------------------------------------------------------------------
insert into public.parent_profiles (user_id, location_id)
select pg_temp.demo_id(v.n), l.id
from (values (201, 'baqa-al-gharbiyye'), (202, 'baqa-al-gharbiyye'), (203, 'jatt'),
             (204, 'jatt'), (205, 'zemer'), (206, 'zemer')) as v(n, city)
join public.locations l on l.slug = v.city
on conflict (user_id) do nothing;

insert into public.children (id, parent_id, first_name, birth_date)
select pg_temp.demo_id(v.n), pg_temp.demo_id(v.parent), v.first_name, v.birth_date::date
from (values
  (301, 201, 'آدم',  '2019-03-10'), (302, 201, 'سلمى', '2016-08-21'),
  (303, 202, 'يوسف', '2020-01-05'), (304, 202, 'جود',  '2017-11-12'),
  (305, 203, 'ليان', '2021-06-30'), (306, 203, 'كريم', '2014-04-18'),
  (307, 204, 'تالا', '2018-09-09'),
  (308, 205, 'عمر',  '2019-12-01'), (309, 205, 'مريم', '2015-02-14'),
  (310, 206, 'زين',  '2018-05-25')
) as v(n, parent, first_name, birth_date)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Courses. start = today + start_offset; end = start + weeks*7 - 1.
-- sessions_count is recalculated from the weekly schedule further below.
-- -----------------------------------------------------------------------------
insert into public.courses (
  id, instructor_id, category_id, location_id, title, summary, description, venue_name, venue_address,
  min_age, max_age, price_agorot, start_date, end_date, sessions_count, capacity, cover_image_path,
  booking_enabled, allow_cash_payment, status, status_reason, published_at
)
select
  pg_temp.demo_id(v.n), pg_temp.demo_id(v.instructor), cat.id, loc.id, v.title, v.summary,
  d.description, d.venue, d.address, v.min_age, v.max_age, v.price * 100,
  current_date + v.start_offset, current_date + v.start_offset + v.weeks * 7 - 1,
  1, v.capacity, 'demo/covers/' || v.category || '.svg', v.booking, v.booking,
  v.status::public.course_status, v.reason,
  case when v.status in ('published', 'full', 'completed') then now() - interval '20 days' end
from (values
  (1001, 101, 'swimming', 'baqa-al-gharbiyye', 'سباحة للمبتدئين',
   'تعلّم أساسيات السباحة والطفو بأمان وثقة', 5, 8, 650, 12, 10, 10, true, 'published', null),
  (1002, 101, 'swimming', 'baqa-al-gharbiyye', 'سباحة متقدمة — تحسين الأساليب',
   'تطوير السباحة الحرة والظهر والصدر وزيادة القدرة على التحمل', 9, 14, 780, -14, 12, 12, false, 'published', null),
  (1003, 102, 'football', 'baqa-al-gharbiyye', 'مدرسة كرة القدم للصغار',
   'مهارات المراوغة والتمرير واللعب الجماعي بأسلوب ممتع', 6, 9, 450, 7, 12, 20, true, 'published', null),
  (1004, 102, 'basketball', 'baqa-al-gharbiyye', 'كرة السلة — أساسيات ولعب جماعي',
   'التنطيط والتصويب والدفاع ومباريات ودية أسبوعية', 10, 14, 520, 20, 12, 16, false, 'published', null),
  (1005, 103, 'drawing-arts', 'baqa-al-gharbiyye', 'رسم وتلوين للأطفال',
   'رسم حر وتلوين بالألوان المائية والخشبية — الأدوات مشمولة', 6, 10, 380, 5, 8, 6, true, 'published', null),
  (1006, 103, 'educational-workshops', 'baqa-al-gharbiyye', 'ورشة فنون وإعادة تدوير',
   'نصنع ألعابًا وأعمالًا فنية من مواد معاد تدويرها ونتعلّم عن البيئة', 7, 12, 240, 30, 4, 15, false, 'published', null),
  (1007, 104, 'horse-riding', 'jatt', 'ركوب الخيل للمبتدئين',
   'التعامل مع الخيل والجلوس الصحيح والمشي والهرولة', 7, 13, 1200, 10, 8, 8, false, 'published', null),
  (1008, 104, 'horse-riding', 'jatt', 'تعرّف على الخيل — للصغار',
   'تجربة أولى لطيفة: العناية بالحصان وركوب قصير بمرافقة المدرب', 4, 6, 600, 25, 6, 6, false, 'published', null),
  (1009, 105, 'ballet', 'jatt', 'باليه كلاسيكي — مستوى أول',
   'الوضعيات الأساسية والمرونة والتوازن مع عرض ختامي', 4, 7, 550, 8, 12, 14, true, 'published', null),
  (1010, 105, 'dabke-dance', 'jatt', 'رقص إيقاعي للبنات',
   'رقص حديث وإيقاعي لتنمية التناسق والثقة بالنفس', 8, 12, 480, 15, 10, 16, false, 'published', null),
  (1011, 106, 'programming-robotics', 'jatt', 'روبوتات ليغو للمبتدئين',
   'نبني ونبرمج روبوتات ليغو ونتعلم أساسيات الهندسة', 7, 10, 890, 9, 12, 12, true, 'published', null),
  (1012, 106, 'programming-robotics', 'jatt', 'برمجة بايثون للأطفال',
   'من الأوامر الأولى حتى بناء ألعاب صغيرة بلغة بايثون', 11, 15, 950, -7, 14, 12, false, 'published', null),
  (1013, 106, 'mathematics', 'jatt', 'رياضيات ذهنية — حساب سريع',
   'تقنيات الحساب الذهني لتقوية التركيز والسرعة', 6, 11, 420, 18, 10, 15, false, 'published', null),
  (1014, 107, 'chess', 'jatt', 'شطرنج للمبتدئين',
   'حركة القطع والقواعد وخطط بسيطة للفوز', 6, 12, 350, 4, 10, 16, true, 'published', null),
  (1015, 107, 'chess', 'jatt', 'شطرنج متقدم وتحضير للبطولات',
   'افتتاحيات وتكتيكات ونهايات وتحليل مباريات', 10, 16, 480, 35, 12, 10, false, 'published', null),
  (1016, 107, 'mathematics', 'jatt', 'تقوية في الرياضيات — الرابع حتى السادس',
   'مراجعة المنهاج وحل المسائل في مجموعات صغيرة', 9, 12, 600, 11, 12, 8, false, 'published', null),
  (1017, 108, 'martial-arts', 'zemer', 'كاراتيه للأطفال — حزام أبيض',
   'أساسيات الكاراتيه والانضباط واللياقة البدنية', 5, 9, 450, 6, 12, 20, true, 'published', null),
  (1018, 108, 'gymnastics', 'zemer', 'جمباز ومرونة',
   'الشقلبة والتوازن والمرونة على البساط بأمان', 5, 10, 520, 16, 12, 14, false, 'published', null),
  (1019, 109, 'music', 'zemer', 'تعليم العزف على العود',
   'المقامات الأساسية وقراءة النوتة وعزف أغانٍ تراثية', 9, 16, 900, 14, 16, 6, false, 'published', null),
  (1020, 109, 'music', 'zemer', 'بيانو للمبتدئين',
   'وضعية اليدين وقراءة النوتة وعزف مقطوعات بسيطة', 6, 12, 850, 21, 16, 8, false, 'published', null),
  (1021, 109, 'music', 'zemer', 'غناء وإيقاع للصغار',
   'أغانٍ وألعاب إيقاعية تنمّي السمع والذاكرة', 4, 7, 360, 3, 8, 12, false, 'published', null),
  (1022, 110, 'languages', 'zemer', 'إنجليزية بالمحادثة واللعب',
   'مفردات ومحادثة يومية من خلال الألعاب والقصص', 6, 10, 560, 10, 12, 10, true, 'published', null),
  (1023, 110, 'school-preparation', 'zemer', 'جاهزون للصف الأول',
   'مهارات القراءة والكتابة والحساب الأولية والاستعداد النفسي للمدرسة', 5, 6, 700, 40, 10, 10, false, 'published', null),
  (1024, 110, 'languages', 'zemer', 'عبرية للمبتدئين',
   'القراءة والمحادثة الأساسية لطلاب المرحلة الابتدائية', 8, 12, 520, 22, 12, 10, false, 'published', null),
  (1025, 111, 'dabke-dance', 'zemer', 'دبكة فلكلورية للأولاد والبنات',
   'خطوات الدبكة الشعبية والتراث مع مشاركة في عرض المهرجان', 8, 14, 400, 9, 12, 24, false, 'published', null),
  (1026, 102, 'football', 'baqa-al-gharbiyye', 'كرة قدم للبنات',
   'تدريب ممتع للبنات على المهارات الأساسية واللعب الجماعي', 8, 12, 450, 13, 12, 16, false, 'published', null),
  (1027, 101, 'swimming', 'baqa-al-gharbiyye', 'سباحة صيفية مكثفة',
   'خمسة لقاءات أسبوعيًا لثلاثة أسابيع — تقدم سريع', 6, 12, 500, 45, 3, 15, false, 'published', null),
  (1028, 103, 'drawing-arts', 'baqa-al-gharbiyye', 'فن الكوميكس والرسم الرقمي',
   'تصميم الشخصيات ورسم القصص المصوّرة يدويًا وعلى الجهاز اللوحي', 11, 15, 620, 19, 10, 10, false, 'published', null),
  -- Non-public examples (verify visibility rules):
  (1031, 106, 'programming-robotics', 'jatt', 'مخيم روبوتات الربيع',
   'مخيم مكثف لبناء روبوت متكامل', 9, 13, 1100, 50, 2, 12, false, 'pending_approval', null),
  (1032, 102, 'football', 'baqa-al-gharbiyye', 'كرة قدم — دورة شتوية',
   'تدريبات شتوية في الصالة', 7, 11, 400, 15, 8, 16, false, 'suspended', 'بيانات الملعب غير صحيحة'),
  (1033, 109, 'music', 'zemer', 'إيقاع ودرامز — الفصل الماضي',
   'أساسيات الإيقاع على الطبول', 8, 14, 700, -100, 10, 8, false, 'published', null),
  (1034, 101, 'swimming', 'baqa-al-gharbiyye', 'سباحة للمبتدئين — الفصل الماضي',
   'دورة سابقة', 5, 8, 600, -150, 10, 10, true, 'completed', null),
  (1035, 107, 'chess', 'jatt', 'شطرنج صيفي — الفصل الماضي',
   'دورة سابقة', 6, 12, 320, -200, 8, 16, true, 'completed', null),
  (1036, 105, 'ballet', 'jatt', 'باليه — الفصل الماضي',
   'دورة سابقة', 4, 7, 520, -180, 12, 14, true, 'completed', null),
  (1037, 112, 'drawing-arts', 'baqa-al-gharbiyye', 'رسم بالألوان المائية',
   'دورة مدرّب لم تتم الموافقة عليه بعد', 8, 12, 300, 10, 8, 10, false, 'published', null)
) as v(n, instructor, category, city, title, summary, min_age, max_age, price, start_offset, weeks, capacity,
       booking, status, reason)
join public.categories cat on cat.slug = v.category
join public.locations loc on loc.slug = v.city
cross join lateral (
  select
    v.summary || '.' || E'\n\n' ||
    'ماذا سيتعلم الأطفال؟ برنامج متدرّج يناسب الفئة العمرية، مع متابعة شخصية لكل طفل وتقرير قصير للأهل في منتصف الدورة ونهايتها.' || E'\n\n' ||
    'المجموعات صغيرة لضمان الاهتمام بكل مشارك، وجميع المعدات اللازمة متوفرة في المكان. يُرجى الحضور قبل موعد اللقاء بعشر دقائق.'
      as description,
    case loc.slug
      when 'baqa-al-gharbiyye' then 'المركز الجماهيري — باقة الغربية'
      when 'jatt' then 'قاعة النشاطات — جت'
      else 'المركز الثقافي — زيمر'
    end as venue,
    'الشارع الرئيسي، ' || (loc.name ->> 'ar') as address
) d
on conflict (id) do nothing;

-- Draft (deliberately incomplete: no price, dates or image — allowed for drafts only)
insert into public.courses (id, instructor_id, category_id, location_id, title, status)
select pg_temp.demo_id(1030), pg_temp.demo_id(108), c.id, l.id, 'كاراتيه — حزام أصفر (مسودة)', 'draft'
from public.categories c, public.locations l
where c.slug = 'martial-arts' and l.slug = 'zemer'
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Weekly schedules (0 = Sunday … 6 = Saturday)
-- -----------------------------------------------------------------------------
insert into public.course_schedules (course_id, day_of_week, start_time, end_time)
select pg_temp.demo_id(v.course), v.day, v.start_time::time, v.end_time::time
from (values
  (1001, 0, '16:00', '16:45'), (1001, 2, '16:00', '16:45'),
  (1002, 1, '17:00', '18:00'), (1002, 3, '17:00', '18:00'),
  (1003, 2, '16:30', '17:30'), (1003, 4, '16:30', '17:30'),
  (1004, 0, '17:30', '18:45'), (1004, 3, '17:30', '18:45'),
  (1005, 1, '16:00', '17:30'),
  (1006, 5, '10:00', '12:00'),
  (1007, 5, '09:00', '10:00'), (1007, 6, '09:00', '10:00'),
  (1008, 6, '10:30', '11:15'),
  (1009, 0, '16:00', '17:00'), (1009, 3, '16:00', '17:00'),
  (1010, 2, '17:00', '18:15'),
  (1011, 4, '16:00', '17:30'),
  (1012, 1, '17:00', '18:30'),
  (1013, 3, '16:00', '17:00'),
  (1014, 0, '17:00', '18:00'),
  (1015, 2, '18:00', '19:00'), (1015, 4, '18:00', '19:00'),
  (1016, 1, '15:30', '16:30'), (1016, 3, '15:30', '16:30'),
  (1017, 0, '17:00', '18:00'), (1017, 2, '17:00', '18:00'),
  (1018, 1, '16:00', '17:00'), (1018, 4, '16:00', '17:00'),
  (1019, 3, '17:00', '18:00'),
  (1020, 0, '16:00', '17:00'),
  (1021, 4, '16:30', '17:15'),
  (1022, 1, '16:00', '17:00'), (1022, 3, '16:00', '17:00'),
  (1023, 0, '16:00', '17:00'), (1023, 2, '16:00', '17:00'),
  (1024, 4, '16:00', '17:30'),
  (1025, 5, '16:00', '17:30'),
  (1026, 1, '16:30', '17:30'), (1026, 3, '16:30', '17:30'),
  (1027, 0, '09:00', '10:00'), (1027, 1, '09:00', '10:00'), (1027, 2, '09:00', '10:00'),
  (1027, 3, '09:00', '10:00'), (1027, 4, '09:00', '10:00'),
  (1028, 3, '17:00', '18:30'),
  (1031, 0, '09:00', '13:00'), (1031, 1, '09:00', '13:00'),
  (1032, 2, '17:00', '18:00'),
  (1033, 1, '17:00', '18:00'),
  (1034, 0, '16:00', '16:45'), (1034, 2, '16:00', '16:45'),
  (1035, 0, '17:00', '18:00'),
  (1036, 0, '16:00', '17:00'), (1036, 3, '16:00', '17:00'),
  (1037, 4, '16:00', '17:30')
) as v(course, day, start_time, end_time)
on conflict (course_id, day_of_week, start_time) do nothing;

-- Number of sessions = occurrences of the weekly slots between start and end dates.
update public.courses c
set sessions_count = sub.sessions
from (
  select c2.id, count(*)::smallint as sessions
  from public.courses c2
  join public.course_schedules s on s.course_id = c2.id
  join lateral generate_series(c2.start_date, c2.end_date, interval '1 day') as d(day) on true
  where extract(dow from d.day) = s.day_of_week
  group by c2.id
) sub
where c.id = sub.id and c.id in (select pg_temp.demo_id(n) from generate_series(1001, 1037) n);

-- -----------------------------------------------------------------------------
-- Subscriptions: every approved demo instructor is in the free trial (started a
-- month ago). 110's trial ends in 10 days (dashboard warning); 111 is on Basic
-- with its single course listed (demonstrates the plan limit); 107 and 109 are
-- on Unlimited. 112 is still pending approval, so it has no subscription.
-- -----------------------------------------------------------------------------
insert into public.instructor_subscriptions (id, instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
select pg_temp.demo_id(500 + v.n), pg_temp.demo_id(v.n), p.id, 'trialing',
       now() - (v.started_days_ago || ' days')::interval,
       now() - (v.started_days_ago || ' days')::interval + interval '6 months'
from (values
  (101, 'standard', 30), (102, 'standard', 30), (103, 'standard', 30), (104, 'standard', 30),
  (105, 'standard', 30), (106, 'standard', 30), (107, 'unlimited', 30), (108, 'standard', 30),
  (109, 'unlimited', 30), (110, 'standard', 172), (111, 'basic', 30)
) as v(n, plan, started_days_ago)
join public.subscription_plans p on p.code = v.plan
where not exists (select 1 from public.instructor_subscriptions s where s.instructor_id = pg_temp.demo_id(v.n))
on conflict (id) do nothing;

-- Booking & payments add-on for instructors whose courses take bookings.
insert into public.instructor_subscription_addons (subscription_id, addon_id)
select s.id, a.id
from public.instructor_subscriptions s
join public.subscription_addons a on a.code = 'booking_payments'
where s.id in (select pg_temp.demo_id(500 + n) from unnest(array[101, 102, 103, 105, 106, 107, 108, 110]) n)
  and not exists (
    select 1 from public.instructor_subscription_addons x where x.subscription_id = s.id and x.addon_id = a.id
  );

-- -----------------------------------------------------------------------------
-- Bookings (snapshot price + 10% commission on the full price)
-- -----------------------------------------------------------------------------
insert into public.bookings (
  course_id, parent_id, child_id, status, payment_status, payment_option,
  course_price_agorot, commission_rate_bps, commission_agorot, deposit_agorot,
  amount_online_agorot, amount_offline_agorot, confirmed_at, completed_at, created_at
)
select
  c.id, ch.parent_id, ch.id, v.status::public.booking_status, v.payment_status::public.booking_payment_status,
  v.payment_option::public.payment_option,
  c.price_agorot, 1000, round(c.price_agorot * 0.1)::int,
  dep.deposit,
  case v.payment_option when 'full_online' then c.price_agorot when 'deposit_online' then dep.deposit else 0 end,
  case v.payment_option when 'full_online' then 0 when 'deposit_online' then c.price_agorot - dep.deposit else c.price_agorot end,
  case when v.status in ('confirmed', 'completed') then now() - interval '10 days' end,
  case when v.status = 'completed' then now() - interval '90 days' end,
  now() - interval '12 days'
from (values
  (1005, 301, 'confirmed', 'paid', 'full_online'),
  (1005, 302, 'confirmed', 'deposit_paid', 'deposit_online'),
  (1005, 303, 'confirmed', 'paid', 'full_online'),
  (1005, 304, 'confirmed', 'unpaid', 'cash'),
  (1005, 307, 'confirmed', 'paid', 'full_online'),
  (1005, 308, 'confirmed', 'paid', 'full_online'),
  (1001, 301, 'confirmed', 'paid', 'full_online'),
  (1001, 303, 'confirmed', 'deposit_paid', 'deposit_online'),
  (1001, 305, 'pending', 'unpaid', 'cash'),
  (1003, 303, 'confirmed', 'paid', 'full_online'),
  (1003, 304, 'confirmed', 'paid', 'full_online'),
  (1003, 307, 'confirmed', 'unpaid', 'cash'),
  (1003, 308, 'confirmed', 'deposit_paid', 'deposit_online'),
  (1003, 310, 'pending', 'unpaid', 'cash'),
  (1014, 302, 'confirmed', 'paid', 'full_online'),
  (1014, 306, 'confirmed', 'paid', 'full_online'),
  (1014, 309, 'confirmed', 'unpaid', 'cash'),
  (1017, 305, 'confirmed', 'paid', 'full_online'),
  (1017, 308, 'confirmed', 'paid', 'full_online'),
  (1011, 304, 'confirmed', 'paid', 'full_online'),
  (1011, 307, 'confirmed', 'deposit_paid', 'deposit_online'),
  (1011, 310, 'pending', 'unpaid', 'cash'),
  (1022, 301, 'confirmed', 'paid', 'full_online'),
  (1022, 310, 'confirmed', 'paid', 'full_online'),
  (1009, 305, 'confirmed', 'paid', 'full_online'),
  (1034, 301, 'completed', 'paid', 'full_online'),
  (1034, 303, 'completed', 'paid', 'full_online'),
  (1035, 302, 'completed', 'paid', 'full_online'),
  (1035, 306, 'completed', 'paid', 'cash'),
  (1036, 305, 'completed', 'paid', 'full_online'),
  (1036, 307, 'completed', 'paid', 'full_online')
) as v(course, child, status, payment_status, payment_option)
join public.courses c on c.id = pg_temp.demo_id(v.course)
join public.children ch on ch.id = pg_temp.demo_id(v.child)
cross join lateral (
  select case when v.payment_option = 'deposit_online' then (round(c.price_agorot * 0.002) * 100)::int end as deposit
) dep
where not exists (
  select 1 from public.bookings b where b.course_id = c.id and b.child_id = ch.id
);

-- Seats held by active bookings; a course with no seats left becomes 'full'.
update public.courses c
set reserved_seats = coalesce(b.active, 0),
    status = case when c.status = 'published' and coalesce(b.active, 0) >= c.capacity then 'full'::public.course_status
                  else c.status end
from (
  select c2.id, (select count(*) from public.bookings bk
                 where bk.course_id = c2.id and bk.status in ('pending', 'confirmed'))::int as active
  from public.courses c2
) b
where c.id = b.id and c.id in (select pg_temp.demo_id(n) from generate_series(1001, 1037) n);

-- Optional online deposit (20%) on the courses whose demo bookings use one.
update public.courses c
set deposit_agorot = (round(c.price_agorot * 0.002) * 100)::int
where c.id in (select pg_temp.demo_id(n) from unnest(array[1001, 1003, 1005, 1011]) n)
  and c.deposit_agorot is null;

-- Parents leave a phone number when booking (fictional numbers).
update public.users u
set phone = '+972500000' || n
from unnest(array[201, 202, 203, 204, 205, 206]) n
where u.id = pg_temp.demo_id(n) and u.phone is null;

-- Commission per booking: earned once confirmed, pending before.
insert into public.commissions (booking_id, instructor_id, base_amount_agorot, rate_bps, amount_agorot, status, earned_at, created_at)
select b.id, b.instructor_id, b.course_price_agorot, b.commission_rate_bps, b.commission_agorot,
       case when b.status in ('confirmed', 'completed') then 'earned'::public.commission_status
            else 'pending'::public.commission_status end,
       case when b.status in ('confirmed', 'completed') then b.confirmed_at end,
       b.created_at
from public.bookings b
join public.users u on u.id = b.parent_id and u.is_demo
where not exists (select 1 from public.commissions x where x.booking_id = b.id);

-- Simulated online payments and cash received for the paid demo bookings.
insert into public.payments (booking_id, kind, method, provider, provider_reference, amount_agorot, status,
                             succeeded_at, confirmed_by, created_at)
select b.id,
       case when b.payment_status = 'deposit_paid' then 'deposit'::public.payment_kind else 'full'::public.payment_kind end,
       case when b.payment_option = 'cash' then 'cash'::public.payment_method else 'card'::public.payment_method end,
       case when b.payment_option = 'cash' then 'cash' else 'simulated' end,
       case when b.payment_option = 'cash' then null else 'demo-' || b.id end,
       case when b.payment_option = 'cash' then b.amount_offline_agorot else b.amount_online_agorot end,
       'succeeded', b.created_at + interval '5 minutes',
       case when b.payment_option = 'cash' then b.instructor_id end,
       b.created_at
from public.bookings b
join public.users u on u.id = b.parent_id and u.is_demo
where b.payment_status in ('paid', 'deposit_paid')
  and not exists (select 1 from public.payments x where x.booking_id = b.id);

-- Ledger: online money collected for the instructor, minus earned commissions.
insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, payment_id, description, created_at)
select b.instructor_id, 'online_payment', p.amount_agorot, b.id, p.id, p.kind::text, p.succeeded_at
from public.payments p
join public.bookings b on b.id = p.booking_id
join public.users u on u.id = b.parent_id and u.is_demo
where p.provider <> 'cash' and p.status = 'succeeded'
  and not exists (select 1 from public.financial_ledger_entries l where l.payment_id = p.id);

insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot, booking_id, commission_id, description, created_at)
select c.instructor_id, 'commission', -c.amount_agorot, c.booking_id, c.id, 'commission', c.earned_at
from public.commissions c
join public.bookings b on b.id = c.booking_id
join public.users u on u.id = b.parent_id and u.is_demo
where c.status = 'earned' and c.amount_agorot > 0
  and not exists (select 1 from public.financial_ledger_entries l where l.commission_id = c.id);

-- -----------------------------------------------------------------------------
-- Reviews (verified when linked to a booking)
-- -----------------------------------------------------------------------------
insert into public.reviews (course_id, instructor_id, parent_id, booking_id, rating, comment, instructor_reply,
                            instructor_replied_at, created_at)
select
  c.id, c.instructor_id, pg_temp.demo_id(v.parent),
  (select b.id from public.bookings b where b.course_id = c.id and b.parent_id = pg_temp.demo_id(v.parent) limit 1),
  v.rating, v.comment, v.reply, case when v.reply is not null then now() - interval '25 days' end,
  now() - (v.days_ago || ' days')::interval
from (values
  (1034, 201, 5, 'ابني آدم تعلّم السباحة بثقة خلال الدورة، والمدربون صبورون جدًا مع الأطفال.', 'شكرًا لكم! آدم كان من أكثر المشاركين حماسًا.', 40),
  (1034, 202, 5, 'تنظيم ممتاز ومسبح نظيف ومُدفأ. أنصح به لكل الأهل.', null, 38),
  (1002, 205, 4, 'مستوى تدريب جيد وتقدّم واضح، لكن موقف السيارات مزدحم وقت التدريب.', null, 6),
  (1035, 201, 5, 'سلمى أحبّت الشطرنج وصارت تلعب في البيت كل يوم. شكرًا أستاذ يوسف!', null, 120),
  (1035, 203, 4, 'دورة مفيدة جدًا للتركيز، تمنّيت لو كانت المجموعة أصغر قليلًا.', 'ملاحظة في مكانها، قلّصنا عدد المشاركين في الدورات القادمة.', 118),
  (1036, 203, 5, 'ليان تنتظر حصة الباليه كل أسبوع، والعرض الختامي كان رائعًا!', null, 95),
  (1036, 204, 4, 'مدرّبة رائعة ومحبّة للأطفال. القاعة صغيرة بعض الشيء.', null, 92),
  (1012, 206, 5, 'محتوى ممتاز ومناسب للعمر، وابني صار يبرمج ألعابه بنفسه.', null, 3),
  (1033, 202, 5, 'مدرّس صبور ومحترف، وابني تحمّس جدًا للموسيقى.', null, 20),
  (1033, 205, 4, 'تجربة جميلة، والحفلة الختامية كانت مميزة.', null, 18)
) as v(course, parent, rating, comment, reply, days_ago)
join public.courses c on c.id = pg_temp.demo_id(v.course)
on conflict (course_id, parent_id) do nothing;

-- Rating caches (the reviews module maintains these automatically from Stage 7).
update public.courses c
set rating_average = coalesce(r.avg_rating, 0), rating_count = coalesce(r.cnt, 0)
from (
  select c2.id, round(avg(rv.rating), 2) as avg_rating, count(rv.id)::int as cnt
  from public.courses c2
  left join public.reviews rv on rv.course_id = c2.id and rv.status = 'published'
  group by c2.id
) r
where c.id = r.id and c.id in (select pg_temp.demo_id(n) from generate_series(1001, 1037) n);

update public.instructor_profiles ip
set rating_average = coalesce(r.avg_rating, 0), rating_count = coalesce(r.cnt, 0)
from (
  select p.user_id, round(avg(rv.rating), 2) as avg_rating, count(rv.id)::int as cnt
  from public.instructor_profiles p
  left join public.reviews rv on rv.instructor_id = p.user_id and rv.status = 'published'
  group by p.user_id
) r
where ip.user_id = r.user_id and ip.user_id in (select pg_temp.demo_id(n) from generate_series(101, 112) n);

commit;
