"use server";

import { revalidatePath } from "next/cache";
import type { ZodError } from "zod";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import { addChild, removeChild, updateChild, updateMyCity } from "../services/parents.service";
import {
  childDeleteSchema,
  childInputSchema,
  childUpdateSchema,
  parentSettingsSchema,
} from "../validators/child";

const t = getMessages();

function invalid(error: ZodError, values: Record<string, string>): FormState {
  return {
    status: "error",
    message: t.auth.errors.formInvalid,
    fieldErrors: fieldErrorsFromZod(error),
    values,
  };
}

async function run(
  values: Record<string, string>,
  fn: () => Promise<unknown>,
  message: string,
): Promise<FormState> {
  try {
    await fn();
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  revalidatePath("/account", "layout");
  return { status: "success", message };
}

export async function addChildAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = childInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  return run(values, () => addChild(parsed.data), t.account.children.added);
}

export async function updateChildAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = childUpdateSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const { childId, ...input } = parsed.data;
  return run(values, () => updateChild(childId, input), t.account.children.updated);
}

export async function deleteChildAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = childDeleteSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  return run(values, () => removeChild(parsed.data.childId), t.account.children.deleted);
}

export async function updateParentCityAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = parentSettingsSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  return run(values, () => updateMyCity(parsed.data.city ?? null), t.account.saved);
}
