import "server-only";
import { cache } from "react";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import {
  findPublicCourseById,
  listCoursesByInstructor,
  listRelatedCourses,
} from "../repositories/course-listings.repository";
import type { CourseDetails, CourseListItem } from "../types";

/** Public course catalog reads (visitor scope: RLS + public views). */

const visibility = () => ({ includeDemo: shouldShowDemoData() });

/** Memoized per request (shared by generateMetadata and the page). */
export const getPublicCourse = cache((courseId: string): Promise<CourseDetails | null> =>
  withPublicScope((tx) => findPublicCourseById(tx, courseId, visibility())),
);

export function getInstructorPublicCourses(instructorId: string): Promise<CourseListItem[]> {
  return withPublicScope((tx) => listCoursesByInstructor(tx, instructorId, visibility()));
}

export function getRelatedCourses(
  course: Pick<CourseDetails, "id" | "categoryId">,
  limit = 3,
): Promise<CourseListItem[]> {
  return withPublicScope((tx) =>
    listRelatedCourses(tx, { courseId: course.id, categoryId: course.categoryId, limit }, visibility()),
  );
}
