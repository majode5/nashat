import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getPublicSetting } from "@/lib/settings";
import { hasListingAccess } from "../domain/subscription";
import * as repository from "../repositories/subscriptions.repository";
import type { SubscriptionOverview } from "../types";

/**
 * Instructor subscription use cases. Rules (one trial per instructor, approved
 * profiles only, plan limits) are enforced by the database functions; this
 * service maps their error codes to Arabic messages.
 */
const t = getMessages().dashboard.subscription;
const PATH = "/dashboard/subscription";

async function asInstructor<T>(fn: (instructorId: string, tx: DbExecutor) => Promise<T>): Promise<T> {
  const user = await requireUser({ roles: ["instructor"], next: PATH });
  try {
    return await withScope({ kind: "user", userId: user.id }, (tx) => fn(user.id, tx));
  } catch (error) {
    throw mapSubscriptionError(error) ?? error;
  }
}

export function mapSubscriptionError(error: unknown): AppError | null {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  const fail = (userMessage: string) =>
    new AppError("BUSINESS_RULE_VIOLATION", message || "Subscription rule violation", {
      userMessage,
      cause: error,
    });
  if (code === "42501")
    return new AppError("FORBIDDEN", message, { userMessage: getMessages().auth.errors.generic });
  if (code !== "P0001") return null;
  const belowUsage = /^plan_below_usage:(\d+)$/.exec(message);
  if (belowUsage) return fail(t.errors.planBelowUsage(Number(belowUsage[1])));
  const messages: Record<string, string> = {
    instructor_not_approved: t.trial.pendingProfile,
    trial_unavailable: t.trial.unavailable,
    trial_already_used: t.trial.alreadyUsed,
    subscription_exists: t.errors.subscriptionExists,
    subscription_required: t.errors.subscriptionRequired,
    plan_not_found: t.errors.planNotFound,
    addon_unavailable: t.errors.addonUnavailable,
  };
  return messages[message] ? fail(messages[message]) : null;
}

/** Everything the subscription page and dashboard show. */
export async function getMySubscriptionOverview(): Promise<SubscriptionOverview> {
  const [trialEnabled, trialMonths, commissionRateBps] = await Promise.all([
    getPublicSetting("trial.enabled"),
    getPublicSetting("trial.duration_months"),
    getPublicSetting("billing.commission_rate_bps"),
  ]);
  return asInstructor(async (instructorId, tx) => {
    const subscription = await repository.findLatestSubscription(tx, instructorId);
    return {
      subscription,
      plans: await repository.listActivePlans(tx),
      bookingAddon: await repository.findBookingAddon(tx),
      listedCount: await repository.countListedCourses(tx, instructorId),
      hasListingAccess: hasListingAccess(subscription),
      trialUsed: await repository.hasUsedTrial(tx, instructorId),
      trial: { enabled: trialEnabled && trialMonths > 0, months: trialMonths },
      commissionRateBps,
      instructorApproved: await repository.isInstructorApproved(tx, instructorId),
    };
  });
}

export function startMyTrial(planCode: string, withBookingAddon: boolean): Promise<void> {
  return asInstructor((_id, tx) => repository.startTrial(tx, planCode, withBookingAddon));
}

export function changeMyPlan(planCode: string): Promise<void> {
  return asInstructor((_id, tx) => repository.changePlan(tx, planCode));
}

export function setMyBookingAddon(enabled: boolean): Promise<void> {
  return asInstructor((_id, tx) => repository.setBookingAddon(tx, enabled));
}

export function setMyCancellation(cancel: boolean): Promise<void> {
  return asInstructor((_id, tx) => repository.setCancellation(tx, cancel));
}
