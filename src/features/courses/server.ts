import "server-only";

/**
 * Server-only API of the courses feature (repositories and services).
 * Import from "@/features/courses/server" in Server Components, Server
 * Actions and other features' server code.
 */
export {
  COURSE_LISTING_COLUMNS,
  findPublicCourseById,
  listCoursesByInstructor,
  listRelatedCourses,
  mapCourseListingRow,
  type CourseListingRow,
  type ListingVisibility,
} from "./repositories/course-listings.repository";
export {
  getInstructorPublicCourses,
  getPublicCourse,
  getRelatedCourses,
} from "./services/course-catalog.service";
