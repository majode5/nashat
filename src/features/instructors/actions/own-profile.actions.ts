"use server";

import { revalidatePath } from "next/cache";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import { updateMyInstructorProfile } from "../services/own-profile.service";
import { ownInstructorProfileSchema } from "../validators/own-profile";

const t = getMessages();

export async function updateInstructorProfileAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const parsed = ownInstructorProfileSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: t.auth.errors.formInvalid,
      fieldErrors: fieldErrorsFromZod(parsed.error),
      values,
    };
  }
  try {
    await updateMyInstructorProfile(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.auth.errors.generic);
  }
  revalidatePath("/account", "layout");
  revalidatePath("/instructors/[slug]", "page");
  return { status: "success", message: t.account.saved };
}
