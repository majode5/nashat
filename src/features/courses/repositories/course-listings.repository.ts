import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import { resolveMediaUrl } from "@/lib/media";
import type { LocalizedText } from "@/types/common";
import { isCourseStatus } from "../domain/course-status";
import { parseWeeklySchedule } from "../domain/schedule";
import type { CourseDetails, CourseListItem, InstructorKind } from "../types";

/**
 * Reads publicly listed courses from the `public_course_listings` view, which
 * owns the visibility rules (status, end date, approved instructor, active
 * category/location). Repositories never re-implement those rules.
 */

/** Columns for cards. Shared with the search feature. */
export const COURSE_LISTING_COLUMNS = `
  id, title, summary, min_age, max_age, price_agorot, start_date, end_date, sessions_count,
  capacity, seats_left, status, cover_image_path,
  category_id, category_slug, category_name, category_icon,
  location_slug, location_name,
  instructor_id, instructor_slug, instructor_name, instructor_kind, instructor_avatar_path,
  instructor_rating_average, instructor_rating_count,
  weekly_schedule, is_demo`;

export interface CourseListingRow {
  id: string;
  title: string;
  summary: string | null;
  min_age: number;
  max_age: number;
  price_agorot: number;
  start_date: string;
  end_date: string;
  sessions_count: number;
  capacity: number;
  seats_left: number;
  status: string;
  cover_image_path: string | null;
  category_id: string;
  category_slug: string;
  category_name: LocalizedText;
  category_icon: string;
  location_slug: string;
  location_name: LocalizedText;
  instructor_id: string;
  instructor_slug: string;
  instructor_name: string;
  instructor_kind: InstructorKind;
  instructor_avatar_path: string | null;
  instructor_rating_average: number | null;
  instructor_rating_count: number;
  weekly_schedule: unknown;
  is_demo: boolean;
}

interface CourseDetailsRow extends CourseListingRow {
  description: string;
  venue_name: string | null;
  venue_address: string | null;
  booking_enabled: boolean;
}

export function mapCourseListingRow(row: CourseListingRow): CourseListItem {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    minAge: row.min_age,
    maxAge: row.max_age,
    priceAgorot: row.price_agorot,
    startDate: row.start_date,
    endDate: row.end_date,
    sessionsCount: row.sessions_count,
    capacity: row.capacity,
    seatsLeft: row.seats_left,
    status: isCourseStatus(row.status) ? row.status : "published",
    coverUrl: resolveMediaUrl(row.cover_image_path),
    category: { slug: row.category_slug, name: localize(row.category_name), icon: row.category_icon },
    location: { slug: row.location_slug, name: localize(row.location_name) },
    instructor: {
      id: row.instructor_id,
      slug: row.instructor_slug,
      name: row.instructor_name,
      kind: row.instructor_kind,
      avatarUrl: resolveMediaUrl(row.instructor_avatar_path),
      ratingAverage: row.instructor_rating_count > 0 ? row.instructor_rating_average : null,
      ratingCount: row.instructor_rating_count,
    },
    weeklySchedule: parseWeeklySchedule(row.weekly_schedule),
    isDemo: row.is_demo,
  };
}

export interface ListingVisibility {
  /** Include fictional demonstration courses. */
  includeDemo: boolean;
}

const demoFilter = (visibility: ListingVisibility) => (visibility.includeDemo ? "" : "and not is_demo");

export async function findPublicCourseById(
  tx: DbExecutor,
  courseId: string,
  visibility: ListingVisibility,
): Promise<CourseDetails | null> {
  const [row] = await tx.query<CourseDetailsRow>(
    `select ${COURSE_LISTING_COLUMNS}, description, venue_name, venue_address, booking_enabled
       from public.public_course_listings
      where id = $1 ${demoFilter(visibility)}`,
    [courseId],
  );
  if (!row) return null;
  return {
    ...mapCourseListingRow(row),
    description: row.description,
    venueName: row.venue_name,
    venueAddress: row.venue_address,
    bookingEnabled: row.booking_enabled,
    categoryId: row.category_id,
  };
}

export async function listCoursesByInstructor(
  tx: DbExecutor,
  instructorId: string,
  visibility: ListingVisibility,
): Promise<CourseListItem[]> {
  const rows = await tx.query<CourseListingRow>(
    `select ${COURSE_LISTING_COLUMNS}
       from public.public_course_listings
      where instructor_id = $1 ${demoFilter(visibility)}
      order by start_date, title`,
    [instructorId],
  );
  return rows.map(mapCourseListingRow);
}

/** Other open courses in the same category (excluding `courseId`), soonest first. */
export async function listRelatedCourses(
  tx: DbExecutor,
  params: { courseId: string; categoryId: string; limit: number },
  visibility: ListingVisibility,
): Promise<CourseListItem[]> {
  const rows = await tx.query<CourseListingRow>(
    `select ${COURSE_LISTING_COLUMNS}
       from public.public_course_listings
      where category_id = $1 and id <> $2 ${demoFilter(visibility)}
      order by (status = 'full'), start_date, id
      limit $3`,
    [params.categoryId, params.courseId, params.limit],
  );
  return rows.map(mapCourseListingRow);
}

/** Records one page view (the database ignores courses that aren't public). */
export async function recordCourseView(tx: DbExecutor, courseId: string): Promise<void> {
  await tx.query("select public.record_course_view($1)", [courseId]);
}
