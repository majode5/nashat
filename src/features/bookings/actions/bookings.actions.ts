"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import {
  bookCourse,
  cancelMyBooking,
  payMyBooking,
  runInstructorCommand,
} from "../services/bookings.service";
import {
  bookingIdSchema,
  createBookingSchema,
  instructorCommandSchema,
  payBookingSchema,
} from "../validators/booking";

const t = getMessages();
const generic = t.bookings.errors.generic;

/** The parent's booking form (bound to the course id). */
export async function createBookingAction(
  courseId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = createBookingSchema.safeParse({
    childId: formData.get("childId") ?? "",
    option: formData.get("option") ?? "",
    method: formData.get("method"),
    notes: formData.get("notes") ?? undefined,
    phone: formData.get("phone") ?? undefined,
    consent: formData.get("consent") ?? "",
    idempotencyKey: formData.get("idempotencyKey"),
  });
  if (!parsed.success || !bookingIdSchema.safeParse(courseId).success) {
    return {
      status: "error",
      message: t.auth.errors.formInvalid,
      fieldErrors: parsed.success ? {} : fieldErrorsFromZod(parsed.error),
      values,
    };
  }
  let destination: string;
  try {
    destination = (await bookCourse(courseId, parsed.data)).redirectTo;
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  redirect(destination);
}

/** Pays an unpaid online booking (from the parent's booking page). */
export async function payBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = payBookingSchema.safeParse({
    bookingId: formData.get("bookingId"),
    method: formData.get("method"),
  });
  if (!parsed.success) return { status: "error", message: generic };
  let destination: string;
  try {
    destination = await payMyBooking(parsed.data.bookingId, parsed.data.method);
  } catch (error) {
    return formErrorFromException(error, {}, generic);
  }
  redirect(destination);
}

export async function cancelMyBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = bookingIdSchema.safeParse(formData.get("bookingId"));
  if (!parsed.success) return { status: "error", message: generic };
  try {
    await cancelMyBooking(parsed.data);
  } catch (error) {
    return formErrorFromException(error, {}, generic);
  }
  revalidatePath("/", "layout");
  redirect(`/account/bookings/${parsed.data}?done=canceled`);
}

/** Instructor decisions; redirects back with ?done=<outcome> so the message survives the list change. */
export async function instructorBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = instructorCommandSchema.safeParse({
    bookingId: formData.get("bookingId"),
    command: formData.get("command"),
    reason: formData.get("reason") ?? undefined,
    refund: formData.get("refund") ?? undefined,
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: t.auth.errors.formInvalid,
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    };
  }
  let outcome: string;
  try {
    outcome = await runInstructorCommand(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/", "layout");
  const returnTo = String(formData.get("returnTo") ?? "");
  const base =
    returnTo.startsWith("/dashboard/bookings") && !returnTo.startsWith("//")
      ? returnTo
      : "/dashboard/bookings";
  const url = new URL(base, "http://local");
  url.searchParams.set("done", outcome);
  redirect(`${url.pathname}${url.search}`);
}
