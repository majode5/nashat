/**
 * Public API of the courses feature (client-safe).
 * Other modules import from "@/features/courses" only.
 */
export {
  COURSE_STATUSES,
  COURSE_STATUS_TONES,
  ENDED_STATUSES,
  PLAN_LIMIT_COUNTED_STATUSES,
  PUBLICATION_REQUIRED_STATUSES,
  PUBLICLY_LISTED_STATUSES,
  countsTowardPlanLimit,
  isCourseStatus,
  isPubliclyListed,
  requiresPublicationData,
  type CourseStatus,
  type CourseStatusTone,
} from "./domain/course-status";
export { CourseStatusBadge } from "./components/course-status-badge";
