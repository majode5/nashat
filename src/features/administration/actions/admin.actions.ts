"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import {
  cancelBookingByAdmin,
  recordInstructorPayment,
  recordPayout,
  runAccountAdminCommand,
  runCourseAdminCommand,
  runInstructorAdminCommand,
  runRefundCommand,
  saveAddon,
  saveCategory,
  saveLocation,
  savePlan,
  saveRegion,
  saveSettings,
} from "../services/admin.service";
import {
  accountCommandSchema,
  addonSchema,
  adminBookingCancelSchema,
  categorySchema,
  courseCommandSchema,
  instructorCommandSchema,
  instructorPaymentSchema,
  locationSchema,
  payoutSchema,
  planSchema,
  refundCommandSchema,
  regionSchema,
} from "../validators/admin";

const t = getMessages();
const generic = t.admin.common.generic;

/** Form fields as a plain object (all text fields). */
const fields = (formData: FormData) => formValues(formData);

/** Same-site admin path to return to, with ?done=<outcome>. */
function back(formData: FormData, fallback: string, done: string): never {
  const raw = String(formData.get("returnTo") ?? "");
  const base = raw.startsWith("/admin") && !raw.startsWith("//") ? raw : fallback;
  const url = new URL(base, "http://local");
  url.searchParams.set("done", done);
  revalidatePath("/", "layout");
  redirect(`${url.pathname}${url.search}`);
}

function invalid(error: Parameters<typeof fieldErrorsFromZod>[0], values: Record<string, string>): FormState {
  return {
    status: "error",
    message: t.auth.errors.formInvalid,
    fieldErrors: fieldErrorsFromZod(error),
    values,
  };
}

// --- Moderation ------------------------------------------------------------------

export async function instructorCommandAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = instructorCommandSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let status: string;
  try {
    status = await runInstructorAdminCommand(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, `/admin/instructors/${parsed.data.instructorId}`, status);
}

export async function courseCommandAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = courseCommandSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await runCourseAdminCommand(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  const done = { approve: "approved", reject: "rejected", suspend: "suspended", reinstate: "reinstated" }[
    parsed.data.action
  ];
  back(formData, `/admin/courses/${parsed.data.courseId}`, done);
}

export async function accountCommandAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = accountCommandSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let done: string;
  try {
    done = await runAccountAdminCommand(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/users", done);
}

export async function adminCancelBookingAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = adminBookingCancelSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let done: string;
  try {
    done = await cancelBookingByAdmin(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/bookings", done);
}

// --- Finance ---------------------------------------------------------------------

export async function payoutAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = payoutSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await recordPayout(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/finance", "payout");
}

export async function instructorPaymentAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = instructorPaymentSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await recordInstructorPayment(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/finance", "received");
}

export async function refundCommandAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = refundCommandSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let done: string;
  try {
    done = await runRefundCommand(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/finance", done);
}

// --- Catalog ---------------------------------------------------------------------

export async function saveCategoryAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = categorySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await saveCategory(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/categories", parsed.data.id ? "saved" : "created");
}

export async function saveRegionAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = regionSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await saveRegion(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/geography", parsed.data.id ? "saved" : "created");
}

export async function saveLocationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = locationSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await saveLocation(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  back(formData, "/admin/geography", parsed.data.id ? "saved" : "created");
}

// --- Pricing and settings -------------------------------------------------------

export async function savePlanAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = planSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await savePlan(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: t.admin.pricing.saved };
}

export async function saveAddonAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  const parsed = addonSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    await saveAddon(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: t.admin.pricing.saved };
}

export async function saveSettingsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = fields(formData);
  let changed: number;
  try {
    changed = await saveSettings(values);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: changed > 0 ? t.admin.settings.saved : t.admin.settings.unchanged };
}
