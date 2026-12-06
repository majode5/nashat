"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import { moderateReview, replyToReview, reportReview, submitReview } from "../services/reviews.service";
import {
  moderateReviewSchema,
  replyReviewSchema,
  reportReviewSchema,
  submitReviewSchema,
} from "../validators/reviewing";

const t = getMessages();
const generic = t.reviewing.errors.generic;

function invalid(error: Parameters<typeof fieldErrorsFromZod>[0], values: Record<string, string>): FormState {
  return {
    status: "error",
    message: t.auth.errors.formInvalid,
    fieldErrors: fieldErrorsFromZod(error),
    values,
  };
}

/** Same-site path under `prefix` to return to, with ?done=<outcome>. */
function back(formData: FormData, prefix: string, fallback: string, done: string): never {
  const raw = String(formData.get("returnTo") ?? "");
  const base = raw.startsWith(prefix) && !raw.startsWith("//") ? raw : fallback;
  const url = new URL(base, "http://local");
  url.searchParams.set("done", done);
  revalidatePath("/", "layout");
  redirect(`${url.pathname}${url.search}`);
}

/** The parent's review (create or edit), from their booking page. */
export async function submitReviewAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = submitReviewSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await submitReview(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  redirect(`/account/bookings/${parsed.data.bookingId}?done=reviewed`);
}

export async function replyReviewAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = replyReviewSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let outcome: string;
  try {
    outcome = await replyToReview(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/dashboard/reviews", "/dashboard/reviews", outcome);
}

export async function reportReviewAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = reportReviewSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let outcome: string;
  try {
    outcome = await reportReview(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/dashboard/reviews", "/dashboard/reviews", outcome);
}

export async function moderateReviewAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = moderateReviewSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let outcome: string;
  try {
    outcome = await moderateReview(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.admin.common.generic);
  }
  back(formData, "/admin/reviews", "/admin/reviews", outcome);
}
