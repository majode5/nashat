import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { removeStoredFile, storeImage } from "@/lib/storage";
import { todayIsoDate } from "@/utils/format";
import { requiresPublicationData, type CourseStatus } from "../domain/course-status";
import { countSessions, courseCapabilities, publicationIssues } from "../domain/publication";
import { scheduleDays } from "../domain/schedule";
import * as repository from "../repositories/instructor-courses.repository";
import type { OwnCourse, OwnCourseSummary } from "../types";
import type { CourseEditorInput } from "../validators/course-editor";
import { incompleteError, withCourseErrors } from "./course-errors";

/**
 * Instructor course management. Every use case re-checks that the caller is
 * a signed-in instructor and runs AS that instructor, so row-level security
 * and the course guard trigger apply on top of the checks here.
 */
const t = getMessages().dashboard.editor;
const LIST_PATH = "/dashboard/courses";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function asInstructor<T>(
  next: string,
  fn: (instructorId: string, tx: DbExecutor) => Promise<T>,
): Promise<T> {
  const user = await requireUser({ roles: ["instructor"], next });
  return withCourseErrors(() => withScope({ kind: "user", userId: user.id }, (tx) => fn(user.id, tx)));
}

const notFound = () => new AppError("NOT_FOUND", "Course not found", { userMessage: t.errors.notFound });

async function loadOwn(tx: DbExecutor, instructorId: string, courseId: string): Promise<OwnCourse> {
  if (!UUID.test(courseId)) throw notFound();
  const course = await repository.findOwnCourse(tx, instructorId, courseId);
  if (!course) throw notFound();
  return course;
}

export function getMyCourses(): Promise<OwnCourseSummary[]> {
  return asInstructor(LIST_PATH, (instructorId, tx) => repository.listOwnCourses(tx, instructorId));
}

/** The course for the editor, or null when it isn't the caller's. */
export function getMyCourse(courseId: string): Promise<OwnCourse | null> {
  return asInstructor(`${LIST_PATH}/${courseId}`, (instructorId, tx) =>
    UUID.test(courseId) ? repository.findOwnCourse(tx, instructorId, courseId) : Promise.resolve(null),
  );
}

export type SaveOutcome = "created" | "saved" | "submitted" | "published" | "reverted";

export interface SaveCourseRequest {
  /** Null to create a new course. */
  courseId: string | null;
  input: CourseEditorInput;
  /** A newly chosen cover image, if any. */
  cover: File | null;
  /** "submit" also sends the course for approval / publication. */
  intent: "save" | "submit";
}

export interface SaveCourseResult {
  courseId: string;
  status: CourseStatus;
  outcome: SaveOutcome;
}

/**
 * Saves the editor form in ONE transaction: content, weekly schedule and,
 * when asked, the submission. If anything fails nothing is saved (and a newly
 * uploaded cover is removed), so the editor can simply show the error.
 *
 * - A listed or submitted course whose new data no longer meets the
 *   publication requirements is moved back to draft (outcome "reverted").
 * - The number of sessions defaults to what the schedule and dates produce.
 */
export async function saveMyCourse(request: SaveCourseRequest): Promise<SaveCourseResult> {
  const user = await requireUser({ roles: ["instructor"], next: LIST_PATH });
  const uploadedCover =
    request.cover && request.cover.size > 0
      ? await storeImage(request.cover, "course-images", user.id)
      : null;
  let replacedCover: string | null = null;

  try {
    const result = await withCourseErrors(() =>
      withScope({ kind: "user", userId: user.id }, async (tx) => {
        const existing = request.courseId ? await loadOwn(tx, user.id, request.courseId) : null;
        if (existing && !courseCapabilities(existing.status).edit) {
          throw new AppError("FORBIDDEN", "Course not editable", { userMessage: t.errors.notEditable });
        }

        const { input } = request;
        const { categoryId, locationId } = await repository.resolveCatalogIds(tx, input.category, input.city);
        const fieldErrors: Record<string, string> = {};
        if (input.category && !categoryId) fieldErrors.category = t.errors.categoryInactive;
        if (input.city && !locationId) fieldErrors.city = t.errors.cityInactive;
        // Turning booking on needs the add-on; a course that already takes bookings keeps it.
        if (
          input.bookingEnabled &&
          !existing?.bookingEnabled &&
          !(await repository.hasBookingAddon(tx, user.id))
        ) {
          fieldErrors.bookingEnabled = getMessages().bookings.errors.addonRequired;
        }
        if (Object.keys(fieldErrors).length > 0) {
          throw new AppError("VALIDATION_FAILED", "Inactive catalog entry", {
            userMessage: getMessages().auth.errors.formInvalid,
            details: { fieldErrors },
          });
        }

        const suggested =
          input.startDate && input.endDate
            ? countSessions(input.startDate, input.endDate, scheduleDays(input.schedule))
            : 0;
        const sessionsCount = input.sessionsCount ?? (suggested > 0 ? suggested : null);
        const coverPath = uploadedCover ?? existing?.coverPath ?? null;
        const issues = publicationIssues(
          {
            title: input.title,
            description: input.description ?? null,
            categorySlug: categoryId ? (input.category ?? null) : null,
            citySlug: locationId ? (input.city ?? null) : null,
            minAge: input.minAge ?? null,
            maxAge: input.maxAge ?? null,
            priceAgorot: input.price ?? null,
            startDate: input.startDate ?? null,
            endDate: input.endDate ?? null,
            sessionsCount,
            capacity: input.capacity ?? null,
            hasCover: coverPath !== null,
            slotCount: input.schedule.length,
          },
          todayIsoDate(),
        );
        if (request.intent === "submit" && issues.length > 0) throw incompleteError(issues);

        const write = { input, categoryId, locationId, sessionsCount, coverPath };
        let courseId: string;
        let reverted = false;
        if (existing) {
          reverted = requiresPublicationData(existing.status) && issues.length > 0;
          await repository.updateOwnCourse(tx, existing.id, write, reverted ? "draft" : null);
          courseId = existing.id;
          if (uploadedCover && existing.coverPath !== uploadedCover) replacedCover = existing.coverPath;
        } else {
          courseId = await repository.insertOwnCourse(tx, user.id, write);
        }
        await repository.replaceSchedule(tx, courseId, input.schedule);

        if (request.intent === "submit") {
          const status = await repository.submitOwnCourse(tx, courseId);
          return {
            courseId,
            status,
            outcome: status === "pending_approval" ? "submitted" : "published",
          } as const;
        }
        const status: CourseStatus = reverted ? "draft" : (existing?.status ?? "draft");
        return {
          courseId,
          status,
          outcome: existing ? (reverted ? "reverted" : "saved") : "created",
        } as const;
      }),
    );
    await removeStoredFile(replacedCover);
    return result;
  } catch (error) {
    await removeStoredFile(uploadedCover);
    throw error;
  }
}

/** Sends a saved course for approval (or publishes it when approval is off). */
export function submitMyCourse(courseId: string): Promise<CourseStatus> {
  return asInstructor(LIST_PATH, async (instructorId, tx) => {
    const course = await loadOwn(tx, instructorId, courseId);
    if (course.issues.length > 0) throw incompleteError(course.issues);
    return repository.submitOwnCourse(tx, course.id);
  });
}

/** Copies a course into a new draft and returns the new id. */
export function duplicateMyCourse(courseId: string): Promise<string> {
  return asInstructor(LIST_PATH, async (instructorId, tx) => {
    const course = await loadOwn(tx, instructorId, courseId);
    return repository.duplicateOwnCourse(tx, course.id);
  });
}

async function moveTo(
  courseId: string,
  target: "draft" | "archived",
  allowed: (status: CourseStatus) => boolean,
) {
  return asInstructor(LIST_PATH, async (instructorId, tx) => {
    const course = await loadOwn(tx, instructorId, courseId);
    if (!allowed(course.status)) {
      throw new AppError("CONFLICT", "Invalid course transition", {
        userMessage: t.errors.invalidTransition,
      });
    }
    await repository.setOwnCourseStatus(tx, course.id, instructorId, target);
  });
}

/** Takes a submitted or listed course off the marketplace (back to draft). */
export function unpublishMyCourse(courseId: string): Promise<void> {
  return moveTo(courseId, "draft", (status) => courseCapabilities(status).unpublish);
}

export function archiveMyCourse(courseId: string): Promise<void> {
  return moveTo(courseId, "archived", (status) => courseCapabilities(status).archive);
}

/** Deletes a draft that never had registrations. */
export async function deleteMyDraft(courseId: string): Promise<void> {
  const cover = await asInstructor(LIST_PATH, async (instructorId, tx) => {
    const course = await loadOwn(tx, instructorId, courseId);
    if (!courseCapabilities(course.status).delete) {
      throw new AppError("CONFLICT", "Only drafts can be deleted", {
        userMessage: t.errors.invalidTransition,
      });
    }
    return repository.deleteOwnDraft(tx, course.id, instructorId);
  });
  if (cover) await removeStoredFile(cover);
}

/** Views of the caller's course pages over the last `days` days. */
export function getMyRecentViews(days = 30): Promise<number> {
  return asInstructor("/dashboard", (instructorId, tx) =>
    repository.countRecentViews(tx, instructorId, days),
  );
}
