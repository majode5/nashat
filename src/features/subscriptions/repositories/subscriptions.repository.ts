import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import type { LocalizedText } from "@/types/common";
import type {
  InstructorSubscription,
  SubscriptionAddon,
  SubscriptionPlan,
  SubscriptionStatus,
} from "../types";

/**
 * Reads run AS the instructor (RLS: own subscriptions; active plans/add-ons
 * are public). Every change goes through the SECURITY DEFINER functions of
 * migration 20261208000100 — the tables accept no direct writes from users.
 */

interface PlanRow {
  code: string;
  name: LocalizedText;
  description: LocalizedText | null;
  max_active_courses: number | null;
  monthly_price_agorot: number;
}

const mapPlan = (row: PlanRow): SubscriptionPlan => ({
  code: row.code,
  name: localize(row.name),
  description: row.description ? localize(row.description) : null,
  maxActiveCourses: row.max_active_courses,
  monthlyPriceAgorot: row.monthly_price_agorot,
});

export async function listActivePlans(tx: DbExecutor): Promise<SubscriptionPlan[]> {
  const rows = await tx.query<PlanRow>(
    `select code, name, description, max_active_courses, monthly_price_agorot
       from public.subscription_plans where is_active order by sort_order, monthly_price_agorot`,
  );
  return rows.map(mapPlan);
}

export async function findBookingAddon(tx: DbExecutor): Promise<SubscriptionAddon | null> {
  const [row] = await tx.query<Omit<PlanRow, "max_active_courses">>(
    `select code, name, description, monthly_price_agorot
       from public.subscription_addons where code = 'booking_payments' and is_active`,
  );
  return row
    ? {
        code: row.code,
        name: localize(row.name),
        description: row.description ? localize(row.description) : null,
        monthlyPriceAgorot: row.monthly_price_agorot,
      }
    : null;
}

interface SubscriptionRow extends PlanRow {
  id: string;
  status: SubscriptionStatus;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  booking_addon_active: boolean;
}

/** The open subscription if any, otherwise the most recent one. */
export async function findLatestSubscription(
  tx: DbExecutor,
  instructorId: string,
): Promise<InstructorSubscription | null> {
  const [row] = await tx.query<SubscriptionRow>(
    `select s.id, s.status, s.trial_starts_at, s.trial_ends_at, s.current_period_end, s.cancel_at_period_end,
            p.code, p.name, p.description, p.max_active_courses, p.monthly_price_agorot,
            exists (select 1 from public.instructor_subscription_addons a
                      join public.subscription_addons ad on ad.id = a.addon_id and ad.code = 'booking_payments'
                     where a.subscription_id = s.id and a.status = 'active') as booking_addon_active
       from public.instructor_subscriptions s
       join public.subscription_plans p on p.id = s.plan_id
      where s.instructor_id = $1
      order by (s.status in ('trialing', 'active', 'past_due')) desc, s.created_at desc
      limit 1`,
    [instructorId],
  );
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    plan: mapPlan(row),
    trialStartsAt: row.trial_starts_at,
    trialEndsAt: row.trial_ends_at,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    bookingAddonActive: row.booking_addon_active,
  };
}

export async function hasUsedTrial(tx: DbExecutor, instructorId: string): Promise<boolean> {
  const [row] = await tx.query<{ used: boolean }>(
    "select exists (select 1 from public.instructor_subscriptions where instructor_id = $1 and trial_starts_at is not null) as used",
    [instructorId],
  );
  return row?.used ?? false;
}

export async function countListedCourses(tx: DbExecutor, instructorId: string): Promise<number> {
  const [row] = await tx.query<{ count: number }>(
    "select count(*)::int as count from public.courses where instructor_id = $1 and status in ('published', 'full')",
    [instructorId],
  );
  return row?.count ?? 0;
}

export async function isInstructorApproved(tx: DbExecutor, instructorId: string): Promise<boolean> {
  const [row] = await tx.query<{ approved: boolean }>(
    "select exists (select 1 from public.instructor_profiles where user_id = $1 and status = 'approved') as approved",
    [instructorId],
  );
  return row?.approved ?? false;
}

export async function startTrial(tx: DbExecutor, planCode: string, withBookingAddon: boolean): Promise<void> {
  await tx.query("select public.start_instructor_trial($1, $2)", [planCode, withBookingAddon]);
}

export async function changePlan(tx: DbExecutor, planCode: string): Promise<void> {
  await tx.query("select public.change_subscription_plan($1)", [planCode]);
}

export async function setBookingAddon(tx: DbExecutor, enabled: boolean): Promise<void> {
  await tx.query("select public.set_booking_addon($1)", [enabled]);
}

export async function setCancellation(tx: DbExecutor, cancel: boolean): Promise<void> {
  await tx.query("select public.set_subscription_cancellation($1)", [cancel]);
}
