"use server";

import { revalidatePath } from "next/cache";
import { getMessages } from "@/i18n";
import { formErrorFromException, type FormState } from "@/lib/forms";
import {
  changeMyPlan,
  setMyBookingAddon,
  setMyCancellation,
  startMyTrial,
} from "../services/subscriptions.service";
import { planCodeSchema, startTrialSchema, toggleSchema } from "../validators/subscription";

const t = getMessages();
const s = t.dashboard.subscription;

async function run(fn: () => Promise<void>, success: string): Promise<FormState> {
  try {
    await fn();
  } catch (error) {
    return formErrorFromException(error, {}, t.auth.errors.generic);
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/", "layout");
  return { status: "success", message: success };
}

const invalid: FormState = { status: "error", message: t.auth.errors.generic };

export async function startTrialAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = startTrialSchema.safeParse({
    plan: formData.get("plan"),
    bookingAddon: formData.get("bookingAddon"),
  });
  if (!parsed.success) return invalid;
  return run(() => startMyTrial(parsed.data.plan, parsed.data.bookingAddon), s.trial.started);
}

export async function changePlanAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = planCodeSchema.safeParse(formData.get("plan"));
  if (!parsed.success) return invalid;
  return run(() => changeMyPlan(parsed.data), s.planChanged);
}

export async function bookingAddonAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = toggleSchema.safeParse(formData.get("enabled"));
  if (!parsed.success) return invalid;
  return run(() => setMyBookingAddon(parsed.data), parsed.data ? s.addonEnabled : s.addonDisabled);
}

export async function cancellationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = toggleSchema.safeParse(formData.get("cancel"));
  if (!parsed.success) return invalid;
  return run(() => setMyCancellation(parsed.data), parsed.data ? s.canceled : s.resumed);
}
