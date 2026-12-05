import "server-only";
import type { CourseListItem } from "@/features/courses";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import type { Paginated } from "@/types/common";
import type { CourseSearchQuery } from "../domain/search-params";
import { searchPublicCourses } from "../repositories/course-search.repository";

export function searchCourses(
  query: CourseSearchQuery,
  pageSize?: number,
): Promise<Paginated<CourseListItem>> {
  return withPublicScope((tx) =>
    searchPublicCourses(tx, query, { includeDemo: shouldShowDemoData(), pageSize }),
  );
}
