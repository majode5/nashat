import "server-only";
import {
  COURSE_LISTING_COLUMNS,
  mapCourseListingRow,
  type CourseListingRow,
} from "@/features/courses/server";
import type { CourseListItem } from "@/features/courses";
import { SqlParams, escapeLike, type DbExecutor } from "@/lib/db";
import type { Paginated } from "@/types/common";
import { shekelsToAgorot } from "@/utils/money";
import {
  SEARCH_PAGE_SIZE,
  searchTerms,
  type CourseSearchQuery,
  type SortOption,
} from "../domain/search-params";

/**
 * Course search over the `public_course_listings` view (visibility rules live
 * in the view). Every user value is bound as a parameter.
 */

const ORDER_BY: Record<SortOption, string> = {
  // Open, upcoming courses first; courses already under way and full ones last.
  soonest: "(status = 'full'), (start_date < public.today_il()), start_date, title, id",
  price_asc: "price_agorot, start_date, id",
  price_desc: "price_agorot desc, start_date, id",
  rating:
    "(case when instructor_rating_count > 0 then instructor_rating_average end) desc nulls last, instructor_rating_count desc, start_date, id",
  newest: "published_at desc nulls last, id",
};

export function buildSearchFilter(query: CourseSearchQuery, includeDemo: boolean, params: SqlParams): string {
  const conditions: string[] = [];
  if (!includeDemo) conditions.push("not is_demo");
  for (const term of searchTerms(query.q)) {
    conditions.push(
      `search_text like '%' || public.normalize_arabic(${params.add(escapeLike(term))}) || '%' escape '\\'`,
    );
  }
  if (query.category) conditions.push(`category_slug = ${params.add(query.category)}`);
  if (query.city) conditions.push(`location_slug = ${params.add(query.city)}`);
  if (query.age !== undefined) {
    const age = params.add(query.age);
    conditions.push(`min_age <= ${age} and max_age >= ${age}`);
  }
  if (query.minPrice !== undefined)
    conditions.push(`price_agorot >= ${params.add(shekelsToAgorot(query.minPrice))}`);
  if (query.maxPrice !== undefined)
    conditions.push(`price_agorot <= ${params.add(shekelsToAgorot(query.maxPrice))}`);
  if (query.startFrom) conditions.push(`start_date >= ${params.add(query.startFrom)}::date`);
  if (query.startTo) conditions.push(`start_date <= ${params.add(query.startTo)}::date`);
  if (query.days.length > 0) {
    conditions.push(
      `cardinality(schedule_days) > 0 and schedule_days <@ ${params.add(query.days)}::smallint[]`,
    );
  }
  if (query.minRating !== undefined) {
    conditions.push(
      `instructor_rating_count > 0 and instructor_rating_average >= ${params.add(query.minRating)}`,
    );
  }
  if (query.available) conditions.push("status = 'published' and seats_left > 0");
  return conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";
}

export async function searchPublicCourses(
  tx: DbExecutor,
  query: CourseSearchQuery,
  options: { includeDemo: boolean; pageSize?: number },
): Promise<Paginated<CourseListItem>> {
  const pageSize = options.pageSize ?? SEARCH_PAGE_SIZE;
  const params = new SqlParams();
  const where = buildSearchFilter(query, options.includeDemo, params);
  const limit = params.add(pageSize);
  const offset = params.add((query.page - 1) * pageSize);

  const rows = await tx.query<CourseListingRow & { total_count: number }>(
    `select ${COURSE_LISTING_COLUMNS}, count(*) over () as total_count
       from public.public_course_listings
       ${where}
      order by ${ORDER_BY[query.sort]}
      limit ${limit} offset ${offset}`,
    params.values,
  );

  let total = rows[0]?.total_count ?? 0;
  if (rows.length === 0 && query.page > 1) {
    // Past the last page: still report the real total so the UI can link back.
    const countParams = new SqlParams();
    const countWhere = buildSearchFilter(query, options.includeDemo, countParams);
    const [count] = await tx.query<{ total: number }>(
      `select count(*) as total from public.public_course_listings ${countWhere}`,
      countParams.values,
    );
    total = count?.total ?? 0;
  }

  return { items: rows.map(mapCourseListingRow), total, page: query.page, pageSize };
}
