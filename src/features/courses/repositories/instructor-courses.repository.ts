import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import { resolveMediaUrl } from "@/lib/media";
import type { LocalizedText } from "@/types/common";
import { isCourseStatus, type CourseStatus } from "../domain/course-status";
import { PUBLICATION_ISSUES, type PublicationIssue } from "../domain/publication";
import { parseWeeklySchedule } from "../domain/schedule";
import type { OwnCourse, OwnCourseSummary } from "../types";
import type { CourseEditorInput } from "../validators/course-editor";

/**
 * The instructor's own courses. Every query runs AS the instructor (user
 * scope): RLS limits rows to their courses and the guard trigger limits
 * status changes; business transitions go through SECURITY DEFINER functions
 * (submit_course, duplicate_course).
 */

const toIssues = (value: unknown): PublicationIssue[] =>
  Array.isArray(value)
    ? value.filter((code): code is PublicationIssue =>
        (PUBLICATION_ISSUES as readonly string[]).includes(code),
      )
    : [];

const toStatus = (value: string): CourseStatus => (isCourseStatus(value) ? value : "draft");

interface SummaryRow {
  id: string;
  title: string | null;
  status: string;
  status_reason: string | null;
  start_date: string | null;
  end_date: string | null;
  capacity: number | null;
  reserved_seats: number;
  view_count: number;
  price_agorot: number | null;
  cover_image_path: string | null;
  category_name: LocalizedText | null;
  location_name: LocalizedText | null;
  issues: string[];
  updated_at: string;
}

export async function listOwnCourses(tx: DbExecutor, instructorId: string): Promise<OwnCourseSummary[]> {
  const rows = await tx.query<SummaryRow>(
    `select c.id, c.title, c.status, c.status_reason, c.start_date, c.end_date, c.capacity, c.reserved_seats,
            c.view_count, c.price_agorot, c.cover_image_path, cat.name as category_name, loc.name as location_name,
            public.course_publication_issues(c.id) as issues, c.updated_at
       from public.courses c
       left join public.categories cat on cat.id = c.category_id
       left join public.locations loc on loc.id = c.location_id
      where c.instructor_id = $1
      order by c.updated_at desc`,
    [instructorId],
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: toStatus(row.status),
    statusReason: row.status_reason,
    startDate: row.start_date,
    endDate: row.end_date,
    capacity: row.capacity,
    reservedSeats: row.reserved_seats,
    viewCount: row.view_count,
    priceAgorot: row.price_agorot,
    coverUrl: resolveMediaUrl(row.cover_image_path),
    categoryName: row.category_name ? localize(row.category_name) : null,
    cityName: row.location_name ? localize(row.location_name) : null,
    issues: toIssues(row.issues),
    updatedAt: row.updated_at,
  }));
}

interface CourseRow {
  id: string;
  status: string;
  status_reason: string | null;
  title: string | null;
  summary: string | null;
  description: string | null;
  category_slug: string | null;
  city_slug: string | null;
  venue_name: string | null;
  venue_address: string | null;
  min_age: number | null;
  max_age: number | null;
  price_agorot: number | null;
  capacity: number | null;
  reserved_seats: number;
  start_date: string | null;
  end_date: string | null;
  sessions_count: number | null;
  cover_image_path: string | null;
  booking_enabled: boolean;
  allow_cash_payment: boolean;
  deposit_agorot: number | null;
  schedule: unknown;
  issues: string[];
}

export async function findOwnCourse(
  tx: DbExecutor,
  instructorId: string,
  courseId: string,
): Promise<OwnCourse | null> {
  const [row] = await tx.query<CourseRow>(
    `select c.id, c.status, c.status_reason, c.title, c.summary, c.description,
            cat.slug as category_slug, loc.slug as city_slug, c.venue_name, c.venue_address,
            c.min_age, c.max_age, c.price_agorot, c.capacity, c.reserved_seats,
            c.start_date, c.end_date, c.sessions_count, c.cover_image_path,
            c.booking_enabled, c.allow_cash_payment, c.deposit_agorot,
            coalesce((select jsonb_agg(jsonb_build_object('day', s.day_of_week, 'start', to_char(s.start_time, 'HH24:MI'),
                                                          'end', to_char(s.end_time, 'HH24:MI'))
                                       order by s.day_of_week, s.start_time)
                        from public.course_schedules s where s.course_id = c.id), '[]'::jsonb) as schedule,
            public.course_publication_issues(c.id) as issues
       from public.courses c
       left join public.categories cat on cat.id = c.category_id
       left join public.locations loc on loc.id = c.location_id
      where c.id = $1 and c.instructor_id = $2`,
    [courseId, instructorId],
  );
  if (!row) return null;
  return {
    id: row.id,
    status: toStatus(row.status),
    statusReason: row.status_reason,
    title: row.title,
    summary: row.summary,
    description: row.description,
    categorySlug: row.category_slug,
    citySlug: row.city_slug,
    venueName: row.venue_name,
    venueAddress: row.venue_address,
    minAge: row.min_age,
    maxAge: row.max_age,
    priceAgorot: row.price_agorot,
    capacity: row.capacity,
    reservedSeats: row.reserved_seats,
    startDate: row.start_date,
    endDate: row.end_date,
    sessionsCount: row.sessions_count,
    coverPath: row.cover_image_path,
    coverUrl: resolveMediaUrl(row.cover_image_path),
    schedule: parseWeeklySchedule(row.schedule),
    bookingEnabled: row.booking_enabled,
    allowCashPayment: row.allow_cash_payment,
    depositAgorot: row.deposit_agorot,
    issues: toIssues(row.issues),
  };
}

/** Ids of the active category and city named by slug (null when missing or inactive). */
export async function resolveCatalogIds(
  tx: DbExecutor,
  categorySlug: string | undefined,
  citySlug: string | undefined,
): Promise<{ categoryId: string | null; locationId: string | null }> {
  const [row] = await tx.query<{ category_id: string | null; location_id: string | null }>(
    `select (select id from public.categories where slug = $1 and is_active) as category_id,
            (select id from public.locations where slug = $2 and is_active) as location_id`,
    [categorySlug ?? null, citySlug ?? null],
  );
  return { categoryId: row?.category_id ?? null, locationId: row?.location_id ?? null };
}

export interface CourseWrite {
  input: CourseEditorInput;
  categoryId: string | null;
  locationId: string | null;
  sessionsCount: number | null;
  coverPath: string | null;
}

/** Booking settings ($n, $n+1, $n+2 after the content parameters). */
const bookingParams = ({ input }: CourseWrite) => [
  input.bookingEnabled,
  input.allowCash,
  input.deposit ?? null,
];

const writeParams = ({ input, categoryId, locationId, sessionsCount, coverPath }: CourseWrite) => [
  input.title,
  input.summary ?? null,
  input.description ?? null,
  categoryId,
  locationId,
  input.venueName ?? null,
  input.venueAddress ?? null,
  input.minAge ?? null,
  input.maxAge ?? null,
  input.price ?? null,
  input.capacity ?? null,
  input.startDate ?? null,
  input.endDate ?? null,
  sessionsCount,
  coverPath,
];

export async function insertOwnCourse(
  tx: DbExecutor,
  instructorId: string,
  data: CourseWrite,
): Promise<string> {
  const [row] = await tx.query<{ id: string }>(
    `insert into public.courses (
       title, summary, description, category_id, location_id, venue_name, venue_address,
       min_age, max_age, price_agorot, capacity, start_date, end_date, sessions_count, cover_image_path,
       instructor_id, booking_enabled, allow_cash_payment, deposit_agorot
     ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
     returning id`,
    [...writeParams(data), instructorId, ...bookingParams(data)],
  );
  return row!.id;
}

/**
 * Updates the course content. `nextStatus` moves a listed course back to
 * draft in the same statement when the new data no longer meets the
 * publication requirements (otherwise the CHECK constraint would reject it).
 */
export async function updateOwnCourse(
  tx: DbExecutor,
  courseId: string,
  data: CourseWrite,
  nextStatus: CourseStatus | null,
): Promise<void> {
  await tx.query(
    `update public.courses set
        title = $1, summary = $2, description = $3, category_id = $4, location_id = $5, venue_name = $6,
        venue_address = $7, min_age = $8, max_age = $9, price_agorot = $10, capacity = $11, start_date = $12,
        end_date = $13, sessions_count = $14, cover_image_path = $15,
        booking_enabled = $18, allow_cash_payment = $19, deposit_agorot = $20,
        status = coalesce($17::public.course_status, status),
        status_reason = case when $17::text is null then status_reason else null end
      where id = $16`,
    [...writeParams(data), courseId, nextStatus, ...bookingParams(data)],
  );
}

/** Replaces the weekly schedule (the slot trigger checks the result at commit). */
export async function replaceSchedule(
  tx: DbExecutor,
  courseId: string,
  slots: readonly { day: number; start: string; end: string }[],
): Promise<void> {
  await tx.query("delete from public.course_schedules where course_id = $1", [courseId]);
  if (slots.length === 0) return;
  await tx.query(
    `insert into public.course_schedules (course_id, day_of_week, start_time, end_time)
     select $1, s.day, s.start_time::time, s.end_time::time
       from jsonb_to_recordset($2::jsonb) as s(day smallint, start_time text, end_time text)`,
    [
      courseId,
      JSON.stringify(slots.map((slot) => ({ day: slot.day, start_time: slot.start, end_time: slot.end }))),
    ],
  );
}

export async function publicationIssuesOf(tx: DbExecutor, courseId: string): Promise<PublicationIssue[]> {
  const [row] = await tx.query<{ issues: string[] }>(
    "select public.course_publication_issues($1) as issues",
    [courseId],
  );
  return toIssues(row?.issues);
}

export async function submitOwnCourse(tx: DbExecutor, courseId: string): Promise<CourseStatus> {
  const [row] = await tx.query<{ status: string }>("select public.submit_course($1) as status", [courseId]);
  return toStatus(row!.status);
}

export async function duplicateOwnCourse(tx: DbExecutor, courseId: string): Promise<string> {
  const [row] = await tx.query<{ id: string }>("select public.duplicate_course($1) as id", [courseId]);
  return row!.id;
}

/** Sets draft/archived (the guard trigger rejects anything else). Returns false when no row matched. */
export async function setOwnCourseStatus(
  tx: DbExecutor,
  courseId: string,
  instructorId: string,
  status: "draft" | "archived",
): Promise<boolean> {
  const rows = await tx.query<{ id: string }>(
    "update public.courses set status = $3 where id = $1 and instructor_id = $2 returning id",
    [courseId, instructorId, status],
  );
  return rows.length > 0;
}

export async function deleteOwnDraft(
  tx: DbExecutor,
  courseId: string,
  instructorId: string,
): Promise<string | null | undefined> {
  const rows = await tx.query<{ cover_image_path: string | null }>(
    "delete from public.courses where id = $1 and instructor_id = $2 and status = 'draft' returning cover_image_path",
    [courseId, instructorId],
  );
  return rows.length ? rows[0]!.cover_image_path : undefined;
}

/** Course page views of all the instructor's courses over the last `days` days (Israel dates). */
export async function countRecentViews(tx: DbExecutor, instructorId: string, days: number): Promise<number> {
  const [row] = await tx.query<{ views: number }>(
    `select coalesce(sum(s.views), 0)::int as views
       from public.course_daily_stats s
       join public.courses c on c.id = s.course_id
      where c.instructor_id = $1 and s.stat_date > public.today_il() - $2::int`,
    [instructorId, days],
  );
  return row?.views ?? 0;
}

/** Whether the instructor's running subscription includes the booking & payments add-on. */
export async function hasBookingAddon(tx: DbExecutor, instructorId: string): Promise<boolean> {
  const [row] = await tx.query<{ active: boolean }>(
    "select public.instructor_has_booking_addon($1) as active",
    [instructorId],
  );
  return row?.active === true;
}
