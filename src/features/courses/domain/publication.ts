import { parseIsoDate } from "@/utils/format";
import type { DayOfWeek } from "@/utils/format";
import type { CourseStatus } from "./course-status";

/**
 * Publication requirements — the rule that decides whether a course may be
 * submitted, listed or stay listed. The database is the authority
 * (`public.course_publication_issues`, migration 20261208000100); this pure
 * mirror gives the editor instant feedback. Codes and order are identical.
 */
export const PUBLICATION_ISSUES = [
  "title",
  "description",
  "category",
  "location",
  "ages",
  "price",
  "dates",
  "ended",
  "sessions",
  "capacity",
  "cover",
  "schedule",
] as const;

export type PublicationIssue = (typeof PUBLICATION_ISSUES)[number];

/** The editor form field each requirement points at. */
export const PUBLICATION_ISSUE_FIELD: Record<PublicationIssue, string> = {
  title: "title",
  description: "description",
  category: "category",
  location: "city",
  ages: "minAge",
  price: "price",
  dates: "startDate",
  ended: "endDate",
  sessions: "sessionsCount",
  capacity: "capacity",
  cover: "cover",
  schedule: "schedule",
};

export interface PublicationCandidate {
  title: string | null;
  description: string | null;
  categorySlug: string | null;
  citySlug: string | null;
  minAge: number | null;
  maxAge: number | null;
  priceAgorot: number | null;
  startDate: string | null;
  endDate: string | null;
  sessionsCount: number | null;
  capacity: number | null;
  hasCover: boolean;
  slotCount: number;
}

/** Missing requirements of a course, in the database's order. `today` is the Israel date. */
export function publicationIssues(course: PublicationCandidate, today: string): PublicationIssue[] {
  const issues: PublicationIssue[] = [];
  if (!course.title) issues.push("title");
  if (!course.description) issues.push("description");
  if (!course.categorySlug) issues.push("category");
  if (!course.citySlug) issues.push("location");
  if (course.minAge === null || course.maxAge === null) issues.push("ages");
  if (course.priceAgorot === null) issues.push("price");
  if (!course.startDate || !course.endDate) issues.push("dates");
  else if (course.endDate < today) issues.push("ended");
  if (course.sessionsCount === null) issues.push("sessions");
  if (course.capacity === null) issues.push("capacity");
  if (!course.hasCover) issues.push("cover");
  if (course.slotCount === 0) issues.push("schedule");
  return issues;
}

/** Parses the database's "course_incomplete:title,price" error into issue codes. */
export function parseIncompleteError(message: string): PublicationIssue[] | null {
  const match = /^course_incomplete:(.*)$/.exec(message);
  if (!match) return null;
  return match[1]!
    .split(",")
    .filter((code): code is PublicationIssue => (PUBLICATION_ISSUES as readonly string[]).includes(code));
}

/**
 * Number of meetings the weekly slots produce between two dates (inclusive).
 * Shown as a suggestion; instructors may enter a different number (holidays).
 */
export function countSessions(startDate: string, endDate: string, days: readonly DayOfWeek[]): number {
  if (endDate < startDate || days.length === 0) return 0;
  const start = parseIsoDate(startDate).getTime();
  const end = parseIsoDate(endDate).getTime();
  const totalDays = Math.round((end - start) / 86_400_000) + 1;
  const firstDay = parseIsoDate(startDate).getUTCDay();
  let count = 0;
  for (const day of days) {
    const offset = (day - firstDay + 7) % 7;
    if (offset < totalDays) count += Math.floor((totalDays - 1 - offset) / 7) + 1;
  }
  return count;
}

/** What the instructor may do with a course in each status (the database enforces the same). */
export interface CourseCapabilities {
  edit: boolean;
  submit: boolean;
  unpublish: boolean;
  archive: boolean;
  delete: boolean;
}

export function courseCapabilities(status: CourseStatus): CourseCapabilities {
  return {
    edit: !["completed", "suspended", "archived"].includes(status),
    submit: ["draft", "expired"].includes(status),
    unpublish: ["pending_approval", "published", "full"].includes(status),
    archive: ["draft", "completed", "expired"].includes(status),
    delete: status === "draft",
  };
}
