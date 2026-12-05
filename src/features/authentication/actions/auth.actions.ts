"use server";

import { revalidatePath } from "next/cache";
import type { ZodError } from "zod";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import { safeRedirectPath } from "../domain/safe-redirect";
import {
  changePassword,
  completePasswordReset,
  requestPasswordReset,
  signIn,
  signOut,
  signUp,
} from "../services/auth.service";
import { updateProfile } from "../services/profile.service";
import {
  passwordChangeSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  profileUpdateSchema,
  signInSchema,
  signUpSchema,
} from "../validators/auth";

/**
 * Server Actions are public HTTP endpoints: each one validates its input with
 * Zod and relies on services that check authentication and authorization
 * themselves. `redirect()` is called outside try/catch (it throws by design).
 */
const t = getMessages();
const SECRET_FIELDS = ["password", "passwordConfirm", "currentPassword"] as const;

function invalid(error: ZodError, values: Record<string, string>): FormState {
  return {
    status: "error",
    message: t.auth.errors.formInvalid,
    fieldErrors: fieldErrorsFromZod(error),
    values,
  };
}

export async function signUpAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, SECRET_FIELDS);
  const parsed = signUpSchema.safeParse({ ...values, ...secrets(formData) });
  if (!parsed.success) return invalid(parsed.error, values);

  let outcome: Awaited<ReturnType<typeof signUp>>;
  try {
    outcome = await signUp(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  revalidatePath("/", "layout");
  redirect(outcome === "signed_in" ? "/account?welcome=1" : "/register/check-email");
}

export async function signInAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, SECRET_FIELDS);
  const parsed = signInSchema.safeParse({ ...values, ...secrets(formData) });
  if (!parsed.success) return invalid(parsed.error, values);

  try {
    await signIn(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  revalidatePath("/", "layout");
  redirect(safeRedirectPath(values.next));
}

export async function signOutAction(): Promise<void> {
  await signOut();
  revalidatePath("/", "layout");
  redirect("/login?signedOut=1");
}

export async function requestPasswordResetAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = passwordResetRequestSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  try {
    await requestPasswordReset(parsed.data.email);
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  return { status: "success", message: t.auth.forgotSent };
}

export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordResetSchema.safeParse(secrets(formData));
  if (!parsed.success) return invalid(parsed.error, {});

  try {
    await completePasswordReset(parsed.data.password);
  } catch (error) {
    return formErrorFromException(error, {}, t.auth.errors.generic);
  }
  revalidatePath("/", "layout");
  redirect("/account?passwordReset=1");
}

export async function changePasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordChangeSchema.safeParse(secrets(formData));
  if (!parsed.success) return invalid(parsed.error, {});

  try {
    await changePassword(parsed.data);
  } catch (error) {
    return formErrorFromException(error, {}, t.auth.errors.generic);
  }
  return { status: "success", message: t.account.security.changed };
}

export async function updateProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = profileUpdateSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  try {
    await updateProfile(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: t.account.saved };
}

/** Password fields, read separately so they are never echoed back to the form. */
function secrets(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of SECRET_FIELDS) {
    const value = formData.get(name);
    if (typeof value === "string") result[name] = value;
  }
  return result;
}
