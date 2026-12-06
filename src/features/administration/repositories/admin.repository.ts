import "server-only";
import { SqlParams, escapeLike, type DbExecutor } from "@/lib/db";
import type { LocalizedText } from "@/types/common";
import type { InstructorStatus, RefundAttentionStatus, UserRole } from "../domain/admin";
import type {
  AdminAddon,
  AdminBookingRow,
  AdminCategory,
  AdminCourseDetail,
  AdminCourseRow,
  AdminInstructorDetail,
  AdminInstructorRow,
  AdminLocation,
  AdminOverview,
  AdminPlan,
  AdminRegion,
  AdminSetting,
  AdminUserRow,
  AuditEntry,
  InstructorBalance,
  LedgerSummary,
  PageResult,
  RefundNeedingAttention,
  SettlementRow,
} from "../types";

/**
 * Administration data access. Reads run as the signed-in administrator, so
 * row-level security (is_admin()) applies; writes call the audited admin_*
 * database functions (database/migrations/20261210000100_administration.sql).
 */

const like = (params: SqlParams, term: string) => `'%' || ${params.add(escapeLike(term))} || '%'`;
const offset = (page: number, pageSize: number) => (Math.max(page, 1) - 1) * pageSize;

// --- Overview --------------------------------------------------------------------

export async function overview(tx: DbExecutor): Promise<AdminOverview> {
  const [row] = await tx.query<{
    pending_instructors: number;
    pending_courses: number;
    refunds: number;
    held_messages: number;
    reported_reviews: number;
    parents: number;
    approved_instructors: number;
    listed_courses: number;
    active_bookings: number;
    online_payments: number;
    commissions: number;
    owed_to: number;
    owed_by: number;
    trialing: number;
    active: number;
    past_due: number;
  }>(
    `with balances as (
       select instructor_id, sum(amount_agorot) as balance from public.financial_ledger_entries group by instructor_id
     )
     select
       (select count(*) from public.instructor_profiles where status = 'pending')::int as pending_instructors,
       (select count(*) from public.courses where status = 'pending_approval')::int as pending_courses,
       (select count(*) from public.refunds where status in ('failed', 'processing'))::int as refunds,
       (select count(*) from public.messages where moderation_status = 'flagged')::int as held_messages,
       (select count(*) from public.reviews where reported_at is not null)::int as reported_reviews,
       (select count(*) from public.users where role = 'parent' and deleted_at is null)::int as parents,
       (select count(*) from public.instructor_profiles where status = 'approved')::int as approved_instructors,
       (select count(*) from public.courses where status in ('published', 'full'))::int as listed_courses,
       (select count(*) from public.bookings where status in ('pending', 'confirmed'))::int as active_bookings,
       (select coalesce(sum(amount_agorot), 0) from public.financial_ledger_entries where entry_type = 'online_payment')::int as online_payments,
       (select coalesce(-sum(amount_agorot), 0) from public.financial_ledger_entries
         where entry_type in ('commission', 'commission_reversal'))::int as commissions,
       (select coalesce(sum(balance), 0) from balances where balance > 0)::int as owed_to,
       (select coalesce(-sum(balance), 0) from balances where balance < 0)::int as owed_by,
       (select count(*) from public.instructor_subscriptions where status = 'trialing')::int as trialing,
       (select count(*) from public.instructor_subscriptions where status = 'active')::int as active,
       (select count(*) from public.instructor_subscriptions where status = 'past_due')::int as past_due`,
  );
  const r = row!;
  return {
    pendingInstructors: r.pending_instructors,
    pendingCourses: r.pending_courses,
    refundsNeedingAttention: r.refunds,
    heldMessages: r.held_messages,
    reportedReviews: r.reported_reviews,
    parents: r.parents,
    approvedInstructors: r.approved_instructors,
    listedCourses: r.listed_courses,
    activeBookings: r.active_bookings,
    onlinePaymentsAgorot: r.online_payments,
    commissionsAgorot: r.commissions,
    owedToInstructorsAgorot: r.owed_to,
    owedByInstructorsAgorot: r.owed_by,
    subscriptions: { trialing: r.trialing, active: r.active, pastDue: r.past_due },
  };
}

// --- Instructors -----------------------------------------------------------------

interface InstructorRowDb {
  id: string;
  display_name: string;
  slug: string;
  kind: "individual" | "center";
  status: InstructorStatus;
  status_reason: string | null;
  email: string | null;
  phone: string | null;
  account_status: "active" | "suspended";
  city_name: LocalizedText | null;
  listed_courses: number;
  total_courses: number;
  subscription_status: string | null;
  plan_name: LocalizedText | null;
  created_at: string;
  is_demo: boolean;
  total?: number;
}

const INSTRUCTOR_SELECT = `
  p.user_id as id, p.display_name, p.slug, p.kind, p.status, p.status_reason,
  u.email, u.phone, u.status as account_status, l.name as city_name,
  (select count(*) from public.courses c where c.instructor_id = p.user_id and c.status in ('published', 'full'))::int as listed_courses,
  (select count(*) from public.courses c where c.instructor_id = p.user_id)::int as total_courses,
  s.status as subscription_status, sp.name as plan_name, p.created_at, u.is_demo`;

const INSTRUCTOR_FROM = `
  from public.instructor_profiles p
  join public.users u on u.id = p.user_id
  left join public.locations l on l.id = p.location_id
  left join lateral (
    select x.status, x.plan_id from public.instructor_subscriptions x
     where x.instructor_id = p.user_id order by x.created_at desc limit 1
  ) s on true
  left join public.subscription_plans sp on sp.id = s.plan_id`;

const mapInstructor = (r: InstructorRowDb): AdminInstructorRow => ({
  id: r.id,
  displayName: r.display_name,
  slug: r.slug,
  kind: r.kind,
  status: r.status,
  statusReason: r.status_reason,
  email: r.email,
  phone: r.phone,
  accountStatus: r.account_status,
  cityName: r.city_name,
  listedCourses: r.listed_courses,
  totalCourses: r.total_courses,
  subscriptionStatus: r.subscription_status,
  planName: r.plan_name,
  createdAt: r.created_at,
  isDemo: r.is_demo,
});

export async function listInstructors(
  tx: DbExecutor,
  filter: { status: InstructorStatus | null; q: string; page: number; pageSize: number },
): Promise<PageResult<AdminInstructorRow>> {
  const params = new SqlParams();
  const where: string[] = [];
  if (filter.status) where.push(`p.status = ${params.add(filter.status)}`);
  if (filter.q) {
    const term = like(params, filter.q);
    where.push(
      `(p.display_name ilike ${term} escape '\\' or u.email ilike ${term} escape '\\' or u.full_name ilike ${term} escape '\\')`,
    );
  }
  const rows = await tx.query<InstructorRowDb>(
    `select ${INSTRUCTOR_SELECT}, count(*) over ()::int as total ${INSTRUCTOR_FROM}
      ${where.length ? `where ${where.join(" and ")}` : ""}
      order by (p.status = 'pending') desc, p.created_at desc
      limit ${params.add(filter.pageSize)} offset ${params.add(offset(filter.page, filter.pageSize))}`,
    params.values,
  );
  return {
    items: rows.map(mapInstructor),
    total: rows[0]?.total ?? 0,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function getInstructor(tx: DbExecutor, id: string): Promise<AdminInstructorDetail | null> {
  const [row] = await tx.query<
    InstructorRowDb & {
      headline: string | null;
      bio: string | null;
      years_experience: number | null;
      approved_at: string | null;
      trial_ends_at: string | null;
      balance: number;
    }
  >(
    `select ${INSTRUCTOR_SELECT}, p.headline, p.bio, p.years_experience, p.approved_at,
            (select x.trial_ends_at from public.instructor_subscriptions x
              where x.instructor_id = p.user_id order by x.created_at desc limit 1) as trial_ends_at,
            (select coalesce(sum(e.amount_agorot), 0) from public.financial_ledger_entries e
              where e.instructor_id = p.user_id)::int as balance
       ${INSTRUCTOR_FROM}
      where p.user_id = $1`,
    [id],
  );
  if (!row) return null;
  const courses = await tx.query<{ id: string; title: string; status: string; start_date: string | null }>(
    `select id, title, status, start_date from public.courses where instructor_id = $1
      order by (status = 'pending_approval') desc, coalesce(start_date, current_date) desc limit 50`,
    [id],
  );
  return {
    ...mapInstructor(row),
    headline: row.headline,
    bio: row.bio,
    yearsExperience: row.years_experience,
    approvedAt: row.approved_at,
    trialEndsAt: row.trial_ends_at,
    balanceAgorot: row.balance,
    courses: courses.map((c) => ({ id: c.id, title: c.title, status: c.status, startDate: c.start_date })),
  };
}

export async function setInstructorStatus(
  tx: DbExecutor,
  instructorId: string,
  status: InstructorStatus,
  reason: string | null,
): Promise<void> {
  await tx.query("select public.admin_set_instructor_status($1, $2, $3)", [instructorId, status, reason]);
}

// --- Courses ---------------------------------------------------------------------

interface CourseRowDb {
  id: string;
  title: string;
  status: string;
  status_reason: string | null;
  instructor_id: string;
  instructor_name: string;
  category_name: LocalizedText | null;
  city_name: LocalizedText | null;
  start_date: string | null;
  end_date: string | null;
  price_agorot: number | null;
  capacity: number | null;
  reserved_seats: number;
  submitted_at: string | null;
  is_demo: boolean;
  total?: number;
}

const COURSE_SELECT = `
  c.id, c.title, c.status, c.status_reason, c.instructor_id, p.display_name as instructor_name,
  cat.name as category_name, l.name as city_name, c.start_date, c.end_date, c.price_agorot,
  c.capacity, c.reserved_seats, c.submitted_at, u.is_demo`;

const COURSE_FROM = `
  from public.courses c
  join public.instructor_profiles p on p.user_id = c.instructor_id
  join public.users u on u.id = c.instructor_id
  left join public.categories cat on cat.id = c.category_id
  left join public.locations l on l.id = c.location_id`;

const mapCourse = (r: CourseRowDb): AdminCourseRow => ({
  id: r.id,
  title: r.title,
  status: r.status,
  statusReason: r.status_reason,
  instructorId: r.instructor_id,
  instructorName: r.instructor_name,
  categoryName: r.category_name,
  cityName: r.city_name,
  startDate: r.start_date,
  endDate: r.end_date,
  priceAgorot: r.price_agorot,
  capacity: r.capacity,
  reservedSeats: r.reserved_seats,
  submittedAt: r.submitted_at,
  isDemo: r.is_demo,
});

export async function listCourses(
  tx: DbExecutor,
  filter: { statuses: readonly string[]; q: string; page: number; pageSize: number },
): Promise<PageResult<AdminCourseRow>> {
  const params = new SqlParams();
  const where: string[] = [];
  if (filter.statuses.length) where.push(`c.status::text = any(${params.add([...filter.statuses])}::text[])`);
  if (filter.q) {
    const term = like(params, filter.q);
    where.push(`(c.title ilike ${term} escape '\\' or p.display_name ilike ${term} escape '\\')`);
  }
  const rows = await tx.query<CourseRowDb>(
    `select ${COURSE_SELECT}, count(*) over ()::int as total ${COURSE_FROM}
      ${where.length ? `where ${where.join(" and ")}` : ""}
      order by c.submitted_at asc nulls last, c.updated_at desc
      limit ${params.add(filter.pageSize)} offset ${params.add(offset(filter.page, filter.pageSize))}`,
    params.values,
  );
  return {
    items: rows.map(mapCourse),
    total: rows[0]?.total ?? 0,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function getCourse(tx: DbExecutor, id: string): Promise<AdminCourseDetail | null> {
  const [row] = await tx.query<
    CourseRowDb & {
      summary: string | null;
      description: string | null;
      min_age: number | null;
      max_age: number | null;
      venue_name: string | null;
      venue_address: string | null;
      sessions_count: number | null;
      cover_image_path: string | null;
      issues: string[];
      bookings_count: number;
      instructor_status: InstructorStatus;
    }
  >(
    `select ${COURSE_SELECT}, c.summary, c.description, c.min_age, c.max_age, c.venue_name, c.venue_address,
            c.sessions_count, c.cover_image_path, public.course_publication_issues(c.id) as issues,
            (select count(*) from public.bookings b where b.course_id = c.id)::int as bookings_count,
            p.status as instructor_status
       ${COURSE_FROM}
      where c.id = $1`,
    [id],
  );
  if (!row) return null;
  const schedule = await tx.query<{ day_of_week: number; start_time: string; end_time: string }>(
    "select day_of_week, start_time, end_time from public.course_schedules where course_id = $1 order by day_of_week, start_time",
    [id],
  );
  return {
    ...mapCourse(row),
    summary: row.summary,
    description: row.description,
    minAge: row.min_age,
    maxAge: row.max_age,
    venueName: row.venue_name,
    venueAddress: row.venue_address,
    sessionsCount: row.sessions_count,
    coverImagePath: row.cover_image_path,
    issues: row.issues ?? [],
    schedule: schedule.map((s) => ({
      day: s.day_of_week,
      start: s.start_time.slice(0, 5),
      end: s.end_time.slice(0, 5),
    })),
    bookingsCount: row.bookings_count,
    instructorStatus: row.instructor_status,
  };
}

export async function moderateCourse(
  tx: DbExecutor,
  courseId: string,
  action: string,
  reason: string | null,
): Promise<string> {
  const [row] = await tx.query<{ status: string }>(
    "select public.admin_moderate_course($1, $2, $3) as status",
    [courseId, action, reason],
  );
  return row!.status;
}

// --- Users -----------------------------------------------------------------------

export async function listUsers(
  tx: DbExecutor,
  filter: { role: UserRole | null; q: string; page: number; pageSize: number },
): Promise<PageResult<AdminUserRow>> {
  const params = new SqlParams();
  const where = ["u.deleted_at is null"];
  if (filter.role) where.push(`u.role = ${params.add(filter.role)}`);
  if (filter.q) {
    const term = like(params, filter.q);
    where.push(
      `(u.full_name ilike ${term} escape '\\' or u.email ilike ${term} escape '\\' or u.phone ilike ${term} escape '\\')`,
    );
  }
  const rows = await tx.query<{
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    role: UserRole;
    status: "active" | "suspended";
    created_at: string;
    is_demo: boolean;
    total: number;
  }>(
    `select u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at, u.is_demo, count(*) over ()::int as total
       from public.users u
      where ${where.join(" and ")}
      order by u.created_at desc
      limit ${params.add(filter.pageSize)} offset ${params.add(offset(filter.page, filter.pageSize))}`,
    params.values,
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      role: r.role,
      status: r.status,
      createdAt: r.created_at,
      isDemo: r.is_demo,
    })),
    total: rows[0]?.total ?? 0,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function setAccountStatus(
  tx: DbExecutor,
  userId: string,
  status: "active" | "suspended",
  reason: string | null,
): Promise<void> {
  await tx.query("select public.admin_set_account_status($1, $2, $3)", [userId, status, reason]);
}

// --- Bookings --------------------------------------------------------------------

export async function listBookings(
  tx: DbExecutor,
  filter: { statuses: readonly string[]; q: string; page: number; pageSize: number },
): Promise<PageResult<AdminBookingRow>> {
  const params = new SqlParams();
  const where: string[] = [];
  if (filter.statuses.length) where.push(`b.status::text = any(${params.add([...filter.statuses])}::text[])`);
  if (filter.q) {
    const term = like(params, filter.q);
    where.push(
      `(c.title ilike ${term} escape '\\' or ch.first_name ilike ${term} escape '\\' or pu.full_name ilike ${term} escape '\\')`,
    );
  }
  const rows = await tx.query<{
    id: string;
    status: AdminBookingRow["status"];
    payment_status: string;
    payment_option: AdminBookingRow["paymentOption"];
    child_name: string;
    parent_name: string;
    course_id: string;
    course_title: string;
    instructor_name: string;
    price: number;
    paid_online: number;
    refunded: number;
    created_at: string;
    total: number;
  }>(
    `select b.id, b.status, b.payment_status, b.payment_option, ch.first_name as child_name, pu.full_name as parent_name,
            c.id as course_id, c.title as course_title, p.display_name as instructor_name, b.course_price_agorot as price,
            coalesce((select sum(x.amount_agorot) from public.payments x
                       where x.booking_id = b.id and x.status = 'succeeded' and x.provider <> 'cash'), 0)::int as paid_online,
            coalesce((select sum(r.amount_agorot) from public.refunds r
                       where r.booking_id = b.id and r.status = 'succeeded'), 0)::int as refunded,
            b.created_at, count(*) over ()::int as total
       from public.bookings b
       join public.courses c on c.id = b.course_id
       join public.instructor_profiles p on p.user_id = b.instructor_id
       join public.children ch on ch.id = b.child_id
       join public.users pu on pu.id = b.parent_id
      ${where.length ? `where ${where.join(" and ")}` : ""}
      order by b.created_at desc
      limit ${params.add(filter.pageSize)} offset ${params.add(offset(filter.page, filter.pageSize))}`,
    params.values,
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      status: r.status,
      paymentStatus: r.payment_status,
      paymentOption: r.payment_option,
      childName: r.child_name,
      parentName: r.parent_name,
      courseId: r.course_id,
      courseTitle: r.course_title,
      instructorName: r.instructor_name,
      priceAgorot: r.price,
      paidOnlineAgorot: r.paid_online,
      refundedAgorot: r.refunded,
      createdAt: r.created_at,
    })),
    total: rows[0]?.total ?? 0,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

// --- Finance ---------------------------------------------------------------------

export async function ledgerSummary(tx: DbExecutor): Promise<LedgerSummary> {
  const [row] = await tx.query<{
    online: number;
    commissions: number;
    refunds: number;
    payouts: number;
    adjustments: number;
  }>(
    `select coalesce(sum(amount_agorot) filter (where entry_type = 'online_payment'), 0)::int as online,
            coalesce(-sum(amount_agorot) filter (where entry_type in ('commission', 'commission_reversal')), 0)::int as commissions,
            coalesce(-sum(amount_agorot) filter (where entry_type = 'refund'), 0)::int as refunds,
            coalesce(-sum(amount_agorot) filter (where entry_type = 'settlement_payout'), 0)::int as payouts,
            coalesce(sum(amount_agorot) filter (where entry_type = 'adjustment'), 0)::int as adjustments
       from public.financial_ledger_entries`,
  );
  return {
    onlinePayments: row?.online ?? 0,
    commissions: row?.commissions ?? 0,
    refunds: row?.refunds ?? 0,
    payouts: row?.payouts ?? 0,
    adjustments: row?.adjustments ?? 0,
  };
}

export async function instructorBalances(tx: DbExecutor): Promise<InstructorBalance[]> {
  const rows = await tx.query<{
    instructor_id: string;
    display_name: string;
    balance: number;
    last_payout: string | null;
    is_demo: boolean;
  }>(
    `select e.instructor_id, p.display_name, sum(e.amount_agorot)::int as balance,
            (select max(s.paid_at) from public.instructor_settlements s
              where s.instructor_id = e.instructor_id and s.status = 'paid') as last_payout,
            u.is_demo
       from public.financial_ledger_entries e
       join public.instructor_profiles p on p.user_id = e.instructor_id
       join public.users u on u.id = e.instructor_id
      group by e.instructor_id, p.display_name, u.is_demo
     having sum(e.amount_agorot) <> 0
      order by sum(e.amount_agorot) desc`,
  );
  return rows.map((r) => ({
    instructorId: r.instructor_id,
    displayName: r.display_name,
    balanceAgorot: r.balance,
    lastPayoutAt: r.last_payout,
    isDemo: r.is_demo,
  }));
}

export async function refundsNeedingAttention(tx: DbExecutor): Promise<RefundNeedingAttention[]> {
  const rows = await tx.query<{
    id: string;
    status: RefundAttentionStatus;
    amount_agorot: number;
    failure_reason: string | null;
    created_at: string;
    booking_id: string;
    course_title: string;
    parent_name: string;
    child_name: string;
  }>(
    `select r.id, r.status, r.amount_agorot, r.failure_reason, r.created_at, r.booking_id,
            c.title as course_title, pu.full_name as parent_name, ch.first_name as child_name
       from public.refunds r
       join public.bookings b on b.id = r.booking_id
       join public.courses c on c.id = b.course_id
       join public.users pu on pu.id = b.parent_id
       join public.children ch on ch.id = b.child_id
      where r.status in ('failed', 'processing')
      order by r.created_at`,
  );
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    amountAgorot: r.amount_agorot,
    failureReason: r.failure_reason,
    createdAt: r.created_at,
    bookingId: r.booking_id,
    courseTitle: r.course_title,
    parentName: r.parent_name,
    childName: r.child_name,
  }));
}

export async function recentSettlements(tx: DbExecutor, limit = 20): Promise<SettlementRow[]> {
  const rows = await tx.query<{
    id: string;
    display_name: string;
    period_start: string;
    period_end: string;
    net_payout_agorot: number;
    payout_reference: string | null;
    paid_at: string | null;
  }>(
    `select s.id, p.display_name, s.period_start, s.period_end, s.net_payout_agorot, s.payout_reference, s.paid_at
       from public.instructor_settlements s
       join public.instructor_profiles p on p.user_id = s.instructor_id
      order by s.created_at desc limit $1`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.id,
    instructorName: r.display_name,
    periodStart: r.period_start,
    periodEnd: r.period_end,
    netPayoutAgorot: r.net_payout_agorot,
    reference: r.payout_reference,
    paidAt: r.paid_at,
  }));
}

export async function recordPayout(
  tx: DbExecutor,
  instructorId: string,
  reference: string,
  notes: string | null,
) {
  await tx.query("select public.admin_record_payout($1, $2, $3)", [instructorId, reference, notes]);
}

export async function recordInstructorPayment(
  tx: DbExecutor,
  instructorId: string,
  amount: number,
  reference: string,
) {
  await tx.query("select public.admin_record_instructor_payment($1, $2, $3)", [
    instructorId,
    amount,
    reference,
  ]);
}

export async function retryRefund(tx: DbExecutor, refundId: string): Promise<void> {
  await tx.query("select public.admin_retry_refund($1)", [refundId]);
}

export async function completeRefundManually(
  tx: DbExecutor,
  refundId: string,
  reference: string,
): Promise<void> {
  await tx.query("select public.admin_complete_refund_manually($1, $2)", [refundId, reference]);
}

// --- Catalog ---------------------------------------------------------------------

export async function listCategories(tx: DbExecutor): Promise<AdminCategory[]> {
  const rows = await tx.query<{
    id: string;
    slug: string;
    name: LocalizedText;
    description: LocalizedText | null;
    icon: string;
    sort_order: number;
    is_active: boolean;
    usage: number;
  }>(
    `select c.id, c.slug, c.name, c.description, c.icon, c.sort_order, c.is_active,
            (select count(*) from public.courses x where x.category_id = c.id
              and x.status in ('pending_approval', 'published', 'full'))::int as usage
       from public.categories c order by c.sort_order, c.slug`,
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    icon: r.icon,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    usage: r.usage,
  }));
}

export async function listRegions(tx: DbExecutor): Promise<AdminRegion[]> {
  const rows = await tx.query<{
    id: string;
    slug: string;
    name: LocalizedText;
    sort_order: number;
    is_active: boolean;
    active_cities: number;
  }>(
    `select r.id, r.slug, r.name, r.sort_order, r.is_active,
            (select count(*) from public.locations l where l.region_id = r.id and l.is_active)::int as active_cities
       from public.regions r order by r.sort_order, r.slug`,
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    activeCities: r.active_cities,
  }));
}

export async function listLocations(tx: DbExecutor): Promise<AdminLocation[]> {
  const rows = await tx.query<{
    id: string;
    region_id: string;
    slug: string;
    name: LocalizedText;
    latitude: number | null;
    longitude: number | null;
    sort_order: number;
    is_active: boolean;
    usage: number;
  }>(
    `select l.id, l.region_id, l.slug, l.name, l.latitude, l.longitude, l.sort_order, l.is_active,
            (select count(*) from public.courses x where x.location_id = l.id
              and x.status in ('pending_approval', 'published', 'full'))::int as usage
       from public.locations l order by l.sort_order, l.slug`,
  );
  return rows.map((r) => ({
    id: r.id,
    regionId: r.region_id,
    slug: r.slug,
    name: r.name,
    latitude: r.latitude,
    longitude: r.longitude,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    usage: r.usage,
  }));
}

export async function saveCategory(
  tx: DbExecutor,
  c: {
    id: string | null;
    slug: string;
    name: LocalizedText;
    description: LocalizedText | null;
    icon: string;
    sortOrder: number;
    isActive: boolean;
  },
): Promise<string> {
  const [row] = await tx.query<{ id: string }>(
    "select public.admin_save_category($1, $2, $3, $4, $5, $6, $7) as id",
    [c.id, c.slug, c.name, c.description, c.icon, c.sortOrder, c.isActive],
  );
  return row!.id;
}

export async function saveRegion(
  tx: DbExecutor,
  r: { id: string | null; slug: string; name: LocalizedText; sortOrder: number; isActive: boolean },
): Promise<string> {
  const [row] = await tx.query<{ id: string }>("select public.admin_save_region($1, $2, $3, $4, $5) as id", [
    r.id,
    r.slug,
    r.name,
    r.sortOrder,
    r.isActive,
  ]);
  return row!.id;
}

export async function saveLocation(
  tx: DbExecutor,
  l: {
    id: string | null;
    regionId: string;
    slug: string;
    name: LocalizedText;
    latitude: number | null;
    longitude: number | null;
    sortOrder: number;
    isActive: boolean;
  },
): Promise<string> {
  const [row] = await tx.query<{ id: string }>(
    "select public.admin_save_location($1, $2, $3, $4, $5, $6, $7, $8) as id",
    [l.id, l.regionId, l.slug, l.name, l.latitude, l.longitude, l.sortOrder, l.isActive],
  );
  return row!.id;
}

// --- Pricing and settings -------------------------------------------------------

export async function listPlans(tx: DbExecutor): Promise<AdminPlan[]> {
  const rows = await tx.query<{
    id: string;
    code: string;
    name: LocalizedText;
    description: LocalizedText | null;
    monthly_price_agorot: number;
    max_active_courses: number | null;
    sort_order: number;
    is_active: boolean;
    subscribers: number;
  }>(
    `select p.id, p.code, p.name, p.description, p.monthly_price_agorot, p.max_active_courses, p.sort_order, p.is_active,
            (select count(*) from public.instructor_subscriptions s
              where s.plan_id = p.id and s.status in ('trialing', 'active', 'past_due'))::int as subscribers
       from public.subscription_plans p order by p.sort_order, p.code`,
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    monthlyPriceAgorot: r.monthly_price_agorot,
    maxActiveCourses: r.max_active_courses,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    subscribers: r.subscribers,
  }));
}

export async function listAddons(tx: DbExecutor): Promise<AdminAddon[]> {
  const rows = await tx.query<{
    id: string;
    code: string;
    name: LocalizedText;
    description: LocalizedText | null;
    monthly_price_agorot: number;
    is_active: boolean;
  }>(
    "select id, code, name, description, monthly_price_agorot, is_active from public.subscription_addons order by code",
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    monthlyPriceAgorot: r.monthly_price_agorot,
    isActive: r.is_active,
  }));
}

export async function updatePlan(
  tx: DbExecutor,
  p: {
    id: string;
    name: LocalizedText;
    description: LocalizedText | null;
    priceAgorot: number;
    maxCourses: number | null;
    sortOrder: number;
    isActive: boolean;
  },
): Promise<void> {
  await tx.query("select public.admin_update_plan($1, $2, $3, $4, $5, $6, $7)", [
    p.id,
    p.name,
    p.description,
    p.priceAgorot,
    p.maxCourses,
    p.sortOrder,
    p.isActive,
  ]);
}

export async function updateAddon(
  tx: DbExecutor,
  a: {
    id: string;
    name: LocalizedText;
    description: LocalizedText | null;
    priceAgorot: number;
    isActive: boolean;
  },
): Promise<void> {
  await tx.query("select public.admin_update_addon($1, $2, $3, $4, $5)", [
    a.id,
    a.name,
    a.description,
    a.priceAgorot,
    a.isActive,
  ]);
}

export async function listSettings(tx: DbExecutor): Promise<AdminSetting[]> {
  const rows = await tx.query<{ key: string; value: unknown; updated_at: string }>(
    "select key, value, updated_at from public.platform_settings order by key",
  );
  return rows.map((r) => ({ key: r.key, value: r.value, updatedAt: r.updated_at }));
}

export async function updateSetting(tx: DbExecutor, key: string, value: unknown): Promise<void> {
  await tx.query("select public.admin_update_setting($1, $2::jsonb)", [key, JSON.stringify(value)]);
}

// --- Audit log -------------------------------------------------------------------

export async function listAudit(
  tx: DbExecutor,
  filter: { entityType: string | null; entityId: string | null; page: number; pageSize: number },
): Promise<PageResult<AuditEntry>> {
  const params = new SqlParams();
  const where: string[] = [];
  if (filter.entityType) where.push(`a.entity_type = ${params.add(filter.entityType)}`);
  if (filter.entityId) where.push(`a.entity_id = ${params.add(filter.entityId)}`);
  const rows = await tx.query<{
    id: number;
    actor_name: string | null;
    actor_role: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    before_data: unknown;
    after_data: unknown;
    metadata: Record<string, unknown>;
    created_at: string;
    total: number;
  }>(
    `select a.id, u.full_name as actor_name, a.actor_role, a.action, a.entity_type, a.entity_id,
            a.before_data, a.after_data, a.metadata, a.created_at, count(*) over ()::int as total
       from public.audit_logs a
       left join public.users u on u.id = a.actor_id
      ${where.length ? `where ${where.join(" and ")}` : ""}
      order by a.id desc
      limit ${params.add(filter.pageSize)} offset ${params.add(offset(filter.page, filter.pageSize))}`,
    params.values,
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      actorName: r.actor_name,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      before: r.before_data,
      after: r.after_data,
      metadata: r.metadata ?? {},
      createdAt: r.created_at,
    })),
    total: rows[0]?.total ?? 0,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}

export async function auditEntityTypes(tx: DbExecutor): Promise<string[]> {
  const rows = await tx.query<{ entity_type: string }>(
    "select distinct entity_type from public.audit_logs order by entity_type",
  );
  return rows.map((r) => r.entity_type);
}
