import type { UUID } from "@/types/common";
import type { Agorot } from "@/utils/money";

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "expired";

export interface SubscriptionPlan {
  code: string;
  name: string;
  description: string | null;
  /** null = unlimited listed courses. */
  maxActiveCourses: number | null;
  monthlyPriceAgorot: Agorot;
}

export interface SubscriptionAddon {
  code: string;
  name: string;
  description: string | null;
  monthlyPriceAgorot: Agorot;
}

/** The instructor's latest subscription (open or not). */
export interface InstructorSubscription {
  id: UUID;
  status: SubscriptionStatus;
  plan: SubscriptionPlan;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  bookingAddonActive: boolean;
}

export interface SubscriptionOverview {
  subscription: InstructorSubscription | null;
  plans: SubscriptionPlan[];
  bookingAddon: SubscriptionAddon | null;
  /** Courses currently counted against the plan (published + full). */
  listedCount: number;
  hasListingAccess: boolean;
  trialUsed: boolean;
  trial: { enabled: boolean; months: number };
  commissionRateBps: number;
  instructorApproved: boolean;
}
