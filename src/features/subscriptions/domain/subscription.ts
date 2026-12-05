import type { InstructorSubscription, SubscriptionStatus } from "../types";

/**
 * Subscription rules shared by the dashboard and the database. The database
 * is authoritative (instructor_has_listing_access, assert_course_quota); this
 * mirror only drives what the dashboard shows.
 */
export const OPEN_SUBSCRIPTION_STATUSES = [
  "trialing",
  "active",
  "past_due",
] as const satisfies readonly SubscriptionStatus[];

/** Days shown as "ending soon" before a trial ends. */
export const TRIAL_ENDING_SOON_DAYS = 14;

const DAY_MS = 86_400_000;

/** Days left until `iso`, rounded up (1 during the last day; 0 or less once passed). */
export function daysUntil(iso: string, now: Date = new Date()): number {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS);
}

/** Whether the instructor's courses may appear in the marketplace right now. */
export function hasListingAccess(
  subscription: InstructorSubscription | null,
  now: Date = new Date(),
): boolean {
  if (!subscription) return false;
  if (subscription.status === "trialing") {
    return subscription.trialEndsAt !== null && new Date(subscription.trialEndsAt) > now;
  }
  if (subscription.status === "active") {
    return subscription.currentPeriodEnd === null || new Date(subscription.currentPeriodEnd) > now;
  }
  return false;
}

/** Remaining listing slots under the plan (null = unlimited). */
export function remainingCourseSlots(maxActiveCourses: number | null, listedCount: number): number | null {
  return maxActiveCourses === null ? null : Math.max(maxActiveCourses - listedCount, 0);
}

/** Whether moving to a plan would leave more listed courses than it allows. */
export function planFitsUsage(maxActiveCourses: number | null, listedCount: number): boolean {
  return maxActiveCourses === null || listedCount <= maxActiveCourses;
}
