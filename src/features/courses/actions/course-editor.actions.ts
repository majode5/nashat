"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import {
  archiveMyCourse,
  deleteMyDraft,
  duplicateMyCourse,
  saveMyCourse,
  unpublishMyCourse,
  type SaveOutcome,
} from "../services/course-editor.service";
import { courseEditorSchema, courseIntentSchema } from "../validators/course-editor";

const t = getMessages();
const e = t.dashboard.editor;

const OUTCOME_MESSAGES: Record<SaveOutcome, string> = {
  created: e.created,
  saved: e.saved,
  submitted: e.submitted,
  published: e.published,
  reverted: e.revertedToDraft,
};

function revalidateCourses(courseId?: string) {
  revalidatePath("/dashboard", "layout");
  if (courseId) revalidatePath(`/courses/${courseId}`);
  revalidatePath("/", "layout");
}

/**
 * Saves the course editor (create or update), optionally submitting it.
 * New courses redirect to their editor page; existing ones stay in place.
 */
export async function saveCourseAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const courseId = values.courseId || null;
  const intent = courseIntentSchema.parse(values.intent);
  const cover = formData.get("cover");

  const parsed = courseEditorSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: t.auth.errors.formInvalid,
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    };
  }

  let result;
  try {
    result = await saveMyCourse({
      courseId,
      input: parsed.data,
      cover: cover instanceof File ? cover : null,
      intent,
    });
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }

  revalidateCourses(result.courseId);
  if (!courseId) redirect(`/dashboard/courses/${result.courseId}?saved=${result.outcome}`);
  return { status: "success", message: OUTCOME_MESSAGES[result.outcome] };
}

const COMMANDS = ["duplicate", "unpublish", "archive", "delete"] as const;
type CourseCommand = (typeof COMMANDS)[number];

/** List-page commands on one course (duplicate, unpublish, archive, delete). */
export async function courseCommandAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const command = formData.get("command") as CourseCommand;
  const courseId = String(formData.get("courseId") ?? "");
  if (!COMMANDS.includes(command)) return { status: "error", message: t.auth.errors.generic };

  let newCourseId: string | null = null;
  try {
    if (command === "duplicate") newCourseId = await duplicateMyCourse(courseId);
    else if (command === "unpublish") await unpublishMyCourse(courseId);
    else if (command === "archive") await archiveMyCourse(courseId);
    else await deleteMyDraft(courseId);
  } catch (error) {
    return formErrorFromException(error, {}, t.auth.errors.generic);
  }

  revalidateCourses(courseId);
  if (newCourseId) redirect(`/dashboard/courses/${newCourseId}?saved=duplicated`);
  // The course may leave the current list (e.g. the "pending" tab), so the
  // confirmation is shown by the page, not by the button.
  redirect(withDone(String(formData.get("returnTo") ?? ""), command));
}

/** Appends ?done=<command> to a dashboard path (anything else falls back to the course list). */
function withDone(returnTo: string, command: string): string {
  const url = new URL(returnTo || "/dashboard/courses", "http://local");
  const safe = url.origin === "http://local" && /^\/dashboard(\/[\w-]+)*$/.test(url.pathname);
  const target = safe ? url : new URL("/dashboard/courses", "http://local");
  target.searchParams.set("done", command);
  return `${target.pathname}${target.search}`;
}
