/**
 * Administration rules shared by the UI and services (pure functions). The
 * database functions (admin_*) enforce every transition again; these copies
 * decide which actions to OFFER.
 */
import type { LocalizedText } from "@/types/common";

// --- Instructors -----------------------------------------------------------------

export const INSTRUCTOR_STATUSES = ["pending", "approved", "rejected", "suspended"] as const;
export type InstructorStatus = (typeof INSTRUCTOR_STATUSES)[number];

export type InstructorAction = "approve" | "reject" | "suspend" | "reinstate";

/** Target status of each instructor action (admin_set_instructor_status). */
export const INSTRUCTOR_ACTION_STATUS: Record<InstructorAction, InstructorStatus> = {
  approve: "approved",
  reject: "rejected",
  suspend: "suspended",
  reinstate: "approved",
};

export function instructorActions(status: InstructorStatus): InstructorAction[] {
  switch (status) {
    case "pending":
      return ["approve", "reject"];
    case "rejected":
      return ["approve"];
    case "approved":
      return ["suspend"];
    case "suspended":
      return ["reinstate"];
  }
}

export const instructorActionNeedsReason = (action: InstructorAction): boolean =>
  action === "reject" || action === "suspend";

// --- Courses ---------------------------------------------------------------------

export type CourseModerationAction = "approve" | "reject" | "suspend" | "reinstate";

export function courseModerationActions(status: string): CourseModerationAction[] {
  switch (status) {
    case "pending_approval":
      return ["approve", "reject", "suspend"];
    case "published":
    case "full":
      return ["suspend"];
    case "suspended":
      return ["reinstate"];
    default:
      return [];
  }
}

export const courseActionNeedsReason = (action: CourseModerationAction): boolean =>
  action === "reject" || action === "suspend";

/** Admin course list tabs → statuses. */
export const ADMIN_COURSE_TABS = {
  pending: ["pending_approval"],
  listed: ["published", "full"],
  suspended: ["suspended"],
  drafts: ["draft"],
  ended: ["completed", "expired", "archived"],
  all: [],
} as const satisfies Record<string, readonly string[]>;
export type AdminCourseTab = keyof typeof ADMIN_COURSE_TABS;

export const isAdminCourseTab = (value: unknown): value is AdminCourseTab =>
  typeof value === "string" && Object.hasOwn(ADMIN_COURSE_TABS, value);

// --- Accounts --------------------------------------------------------------------

export const USER_ROLES = ["parent", "instructor", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const isUserRole = (value: unknown): value is UserRole =>
  typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);

/** What an administrator may do with an account. Never with their own. */
export function accountActions(
  account: { id: string; status: "active" | "suspended" },
  adminId: string,
): ("suspend" | "reactivate")[] {
  if (account.id === adminId) return [];
  return account.status === "active" ? ["suspend"] : ["reactivate"];
}

// --- Finance ---------------------------------------------------------------------

/**
 * What can be done with an instructor's ledger balance: a positive balance is
 * paid out, a negative one (commission owed, e.g. on cash bookings) is
 * collected from the instructor.
 */
export function balanceActions(balanceAgorot: number): { payout: boolean; receive: boolean } {
  return { payout: balanceAgorot > 0, receive: balanceAgorot < 0 };
}

export const REFUND_ATTENTION_STATUSES = ["failed", "processing"] as const;
export type RefundAttentionStatus = (typeof REFUND_ATTENTION_STATUSES)[number];

// --- Localized names -------------------------------------------------------------

/** Builds the JSONB name from form fields: Arabic required, other locales only when filled. */
export function toLocalizedText(values: {
  ar: string;
  he?: string | undefined;
  en?: string | undefined;
}): LocalizedText {
  const text: Record<string, string> = { ar: values.ar.trim() };
  if (values.he?.trim()) text.he = values.he.trim();
  if (values.en?.trim()) text.en = values.en.trim();
  return text as LocalizedText;
}

// --- Settings --------------------------------------------------------------------

/** How each platform setting is edited in the settings form. */
export const SETTING_FIELDS = [
  { key: "billing.commission_rate_bps", group: "billing", kind: "percent" },
  { key: "billing.reverse_commission_on_cancel", group: "billing", kind: "boolean" },
  { key: "trial.enabled", group: "trial", kind: "boolean" },
  { key: "trial.duration_months", group: "trial", kind: "integer" },
  { key: "trial.reminder_days_before_end", group: "trial", kind: "integerList" },
  { key: "courses.require_admin_approval", group: "courses", kind: "boolean" },
  { key: "bookings.payment_hold_minutes", group: "bookings", kind: "integer" },
  { key: "messaging.contact_restrictions_enabled", group: "messaging", kind: "boolean" },
  { key: "messaging.response_reminder_hours", group: "messaging", kind: "integer" },
] as const;
export type SettingField = (typeof SETTING_FIELDS)[number];
export type SettingKind = SettingField["kind"];

/** Basis points → percent text for the form ("1000" → "10", "1250" → "12.5"). */
export function bpsToPercentText(bps: number): string {
  return String(bps / 100);
}

/** Percent text → basis points, or null when not a valid percentage (max 2 decimals). */
export function percentTextToBps(text: string): number | null {
  const value = Number(text.trim().replace(",", "."));
  if (!text.trim() || !Number.isFinite(value) || value < 0 || value > 100) return null;
  const bps = Math.round(value * 100);
  return Math.abs(bps - value * 100) < 1e-6 ? bps : null;
}

/** "30, 7, 1" → [30, 7, 1] (null when any item is not a positive integer). */
export function parseIntegerList(text: string): number[] | null {
  const items = text
    .split(/[,،\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (!items.every((item) => /^\d+$/.test(item))) return null;
  const numbers = items.map(Number);
  return numbers.every((n) => n > 0) ? numbers : null;
}
