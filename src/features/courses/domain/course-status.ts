/**
 * Course status vocabulary and the visibility rules that depend on it.
 * Mirrors the `course_status` enum in the database (see DATABASE.md).
 * Pure module: no I/O, safe on server and client.
 */
export const COURSE_STATUSES = [
  "draft",
  "pending_approval",
  "published",
  "full",
  "completed",
  "expired",
  "suspended",
  "archived",
] as const;

export type CourseStatus = (typeof COURSE_STATUSES)[number];

/** Statuses visible in the public marketplace (also enforced by RLS). */
export const PUBLICLY_LISTED_STATUSES = ["published", "full"] as const satisfies readonly CourseStatus[];

/**
 * Statuses that consume a slot of the instructor's subscription plan.
 * Only active published courses count — never drafts, history or archives.
 */
export const PLAN_LIMIT_COUNTED_STATUSES = ["published", "full"] as const satisfies readonly CourseStatus[];

/** Statuses that require the complete publication data set (DB CHECK constraint). */
export const PUBLICATION_REQUIRED_STATUSES = [
  "pending_approval",
  "published",
  "full",
] as const satisfies readonly CourseStatus[];

/** Terminal statuses: the course has ended and cannot be booked again. */
export const ENDED_STATUSES = ["completed", "expired"] as const satisfies readonly CourseStatus[];

export function isCourseStatus(value: unknown): value is CourseStatus {
  return typeof value === "string" && (COURSE_STATUSES as readonly string[]).includes(value);
}

export function isPubliclyListed(status: CourseStatus): boolean {
  return (PUBLICLY_LISTED_STATUSES as readonly CourseStatus[]).includes(status);
}

export function countsTowardPlanLimit(status: CourseStatus): boolean {
  return (PLAN_LIMIT_COUNTED_STATUSES as readonly CourseStatus[]).includes(status);
}

export function requiresPublicationData(status: CourseStatus): boolean {
  return (PUBLICATION_REQUIRED_STATUSES as readonly CourseStatus[]).includes(status);
}

/** Visual tone per status, used by status badges across dashboards. */
export type CourseStatusTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export const COURSE_STATUS_TONES: Record<CourseStatus, CourseStatusTone> = {
  draft: "neutral",
  pending_approval: "warning",
  published: "success",
  full: "info",
  completed: "neutral",
  expired: "neutral",
  suspended: "danger",
  archived: "neutral",
};
