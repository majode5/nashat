"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n";
import { fieldErrorsFromZod, formErrorFromException, formValues, type FormState } from "@/lib/forms";
import { messagesBasePath } from "../domain/messaging";
import {
  moderateMessage,
  sendMessage,
  setConversationLock,
  startConversation,
} from "../services/messaging.service";
import {
  conversationLockSchema,
  moderateMessageSchema,
  sendMessageSchema,
  startConversationSchema,
} from "../validators/messaging";

const t = getMessages();
const generic = t.messaging.errors.generic;

function invalid(error: Parameters<typeof fieldErrorsFromZod>[0], values: Record<string, string>): FormState {
  return {
    status: "error",
    message: t.auth.errors.formInvalid,
    fieldErrors: fieldErrorsFromZod(error),
    values,
  };
}

/** A parent's first question to an instructor; opens the conversation. */
export async function startConversationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = startConversationSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let conversationId: string;
  try {
    conversationId = await startConversation(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
  revalidatePath("/", "layout");
  redirect(`/account/messages/${conversationId}`);
}

/** A message in an existing conversation; the composer clears on success. */
export async function sendMessageAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = sendMessageSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  try {
    const result = await sendMessage(parsed.data);
    revalidatePath(`${messagesBasePath(result.role)}/${parsed.data.conversationId}`);
    revalidatePath(messagesBasePath(result.role));
    return {
      status: "success",
      message: result.status === "flagged" ? t.messaging.composer.heldNotice : t.messaging.composer.sent,
    };
  } catch (error) {
    return formErrorFromException(error, values, generic);
  }
}

// --- Administrators ----------------------------------------------------------------

function back(formData: FormData, fallback: string, done: string): never {
  const raw = String(formData.get("returnTo") ?? "");
  const base = raw.startsWith("/admin/messages") && !raw.startsWith("//") ? raw : fallback;
  const url = new URL(base, "http://local");
  url.searchParams.set("done", done);
  revalidatePath("/", "layout");
  redirect(`${url.pathname}${url.search}`);
}

export async function moderateMessageAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = moderateMessageSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let outcome: string;
  try {
    outcome = await moderateMessage(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.admin.common.generic);
  }
  back(formData, "/admin/messages", outcome);
}

export async function conversationLockAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = conversationLockSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  let outcome: string;
  try {
    outcome = await setConversationLock(parsed.data);
  } catch (error) {
    return formErrorFromException(error, values, t.admin.common.generic);
  }
  back(formData, `/admin/messages/${parsed.data.conversationId}`, outcome);
}
