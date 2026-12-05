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
export {
  parseWeeklySchedule,
  pricePerSession,
  scheduleDays,
  seatsState,
  slotDurationMinutes,
  type ScheduleSlot,
  type SeatsState,
} from "./domain/schedule";
export {
  PUBLICATION_ISSUES,
  PUBLICATION_ISSUE_FIELD,
  countSessions,
  courseCapabilities,
  publicationIssues,
  type CourseCapabilities,
  type PublicationCandidate,
  type PublicationIssue,
} from "./domain/publication";
export { MAX_WEEKLY_SLOTS, courseEditorSchema, type CourseEditorInput } from "./validators/course-editor";
export type { CourseDetails, CourseListItem, InstructorKind, OwnCourse, OwnCourseSummary } from "./types";
export { CourseStatusBadge } from "./components/course-status-badge";
export { CourseEditor, type CourseEditorProps } from "./components/course-editor";
export { OwnCourseList } from "./components/own-course-list";
export { CourseCard, type CourseCardProps } from "./components/course-card";
export { CourseCover, type CourseCoverProps } from "./components/course-cover";
export { CourseFacts } from "./components/course-facts";
export { CourseGrid, type CourseGridProps } from "./components/course-grid";
export { SeatsIndicator, type SeatsIndicatorProps } from "./components/seats-indicator";
export { ViewTracker } from "./components/view-tracker";
export { WeeklySchedule, type WeeklyScheduleProps } from "./components/weekly-schedule";
