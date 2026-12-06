import "server-only";
import { parsePlatformSetting, type PlatformSettingKey } from "@/config/platform-settings";
import { requireUser } from "@/features/authentication/server";
import { cancelBookingAsAdmin, mapBookingError } from "@/features/bookings/server";
import { mapCourseDbError } from "@/features/courses/server";
import { executeRefund } from "@/features/payments/server";
import { getMessages } from "@/i18n";
import { withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { formatPrice } from "@/utils/format";
import {
  ADMIN_COURSE_TABS,
  INSTRUCTOR_ACTION_STATUS,
  SETTING_FIELDS,
  bpsToPercentText,
  parseIntegerList,
  percentTextToBps,
  toLocalizedText,
  type AdminCourseTab,
  type InstructorStatus,
  type UserRole,
} from "../domain/admin";
import * as repository from "../repositories/admin.repository";
import type {
  AdminAddon,
  AdminBookingRow,
  AdminCategory,
  AdminCourseDetail,
  AdminCourseRow,
  AdminFinance,
  AdminInstructorDetail,
  AdminInstructorRow,
  AdminLocation,
  AdminOverview,
  AdminPlan,
  AdminRegion,
  AdminUserRow,
  AuditEntry,
  PageResult,
} from "../types";
import type {
  AccountCommandInput,
  AddonInput,
  AdminBookingCancelInput,
  CategoryInput,
  CourseCommandInput,
  InstructorCommandInput,
  InstructorPaymentInput,
  LocationInput,
  PayoutInput,
  PlanInput,
  RefundCommandInput,
  RegionInput,
} from "../validators/admin";

/**
 * Administration use cases. Every function checks the administrator role
 * first (requireUser); the database functions check it again and enforce the
 * transitions. Errors become Arabic messages for the forms.
 */
const t = getMessages().admin;
export const PAGE_SIZE = 25;

// --- Errors ----------------------------------------------------------------------

type ErrorContext = "default" | "region";

export function mapAdminError(error: unknown, context: ErrorContext = "default"): AppError | null {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  const fail = (appCode: ConstructorParameters<typeof AppError>[0], userMessage: string, field?: string) =>
    new AppError(appCode, message || "Administration rule violation", {
      userMessage,
      details: field ? { fieldErrors: { [field]: userMessage } } : undefined,
      cause: error,
    });

  if (code === "42501") return fail("FORBIDDEN", t.common.notAllowed);
  if (code === "P0002") return fail("NOT_FOUND", t.common.notFound);
  if (code !== "P0001") return null;

  const inUse = /^in_use:(\d+)$/.exec(message);
  if (inUse) {
    const n = Number(inUse[1]);
    return fail("CONFLICT", context === "region" ? t.catalog.regionInUse(n) : t.catalog.inUse(n), "isActive");
  }
  const amount = /^invalid_amount:(\d+)$/.exec(message);
  if (amount)
    return fail("VALIDATION_FAILED", t.finance.invalidAmount(formatPrice(Number(amount[1]))), "amount");

  const known: Record<string, [string, string?]> = {
    reason_required: [t.common.reasonRequired, "reason"],
    reference_required: [t.common.referenceRequired, "reference"],
    cannot_change_self: [t.users.cannotChangeSelf],
    slug_taken: [t.catalog.slugTaken, "slug"],
    region_inactive: [t.catalog.regionInactive, "regionId"],
    last_active_plan: [t.pricing.lastActivePlan, "isActive"],
    invalid_setting_value: [t.settings.invalid],
    nothing_to_pay: [t.finance.nothingToPay],
  };
  const hit = known[message];
  if (hit) return fail("BUSINESS_RULE_VIOLATION", hit[0], hit[1]);
  if (message.startsWith("invalid_transition")) return fail("CONFLICT", t.common.invalidTransition);
  // Publication rules (approve / reinstate a course).
  return mapCourseDbError(error);
}

async function asAdmin<T>(
  next: string,
  fn: (tx: DbExecutor, adminId: string) => Promise<T>,
  context?: ErrorContext,
) {
  const user = await requireUser({ roles: ["admin"], next });
  try {
    return await withScope({ kind: "user", userId: user.id }, (tx) => fn(tx, user.id));
  } catch (error) {
    throw mapAdminError(error, context) ?? error;
  }
}

const page = (value: number | undefined) => (value && Number.isInteger(value) && value > 0 ? value : 1);

// --- Overview --------------------------------------------------------------------

export function getAdminOverview(): Promise<AdminOverview> {
  return asAdmin("/admin", (tx) => repository.overview(tx));
}

// --- Instructors -----------------------------------------------------------------

export function getAdminInstructors(filter: {
  status: InstructorStatus | null;
  q?: string;
  page?: number;
}): Promise<PageResult<AdminInstructorRow>> {
  return asAdmin("/admin/instructors", (tx) =>
    repository.listInstructors(tx, {
      status: filter.status,
      q: (filter.q ?? "").trim().slice(0, 100),
      page: page(filter.page),
      pageSize: PAGE_SIZE,
    }),
  );
}

export function getAdminInstructor(id: string): Promise<AdminInstructorDetail | null> {
  return asAdmin(`/admin/instructors/${id}`, (tx) => repository.getInstructor(tx, id));
}

export async function runInstructorAdminCommand(input: InstructorCommandInput): Promise<InstructorStatus> {
  const status = INSTRUCTOR_ACTION_STATUS[input.action];
  await asAdmin("/admin/instructors", (tx) =>
    repository.setInstructorStatus(tx, input.instructorId, status, input.reason ?? null),
  );
  return status;
}

// --- Courses ---------------------------------------------------------------------

export function getAdminCourses(filter: {
  tab: AdminCourseTab;
  q?: string;
  page?: number;
}): Promise<PageResult<AdminCourseRow>> {
  return asAdmin("/admin/courses", (tx) =>
    repository.listCourses(tx, {
      statuses: ADMIN_COURSE_TABS[filter.tab],
      q: (filter.q ?? "").trim().slice(0, 100),
      page: page(filter.page),
      pageSize: PAGE_SIZE,
    }),
  );
}

export function getAdminCourse(id: string): Promise<AdminCourseDetail | null> {
  return asAdmin(`/admin/courses/${id}`, (tx) => repository.getCourse(tx, id));
}

export function runCourseAdminCommand(input: CourseCommandInput): Promise<string> {
  return asAdmin("/admin/courses", (tx) =>
    repository.moderateCourse(tx, input.courseId, input.action, input.reason ?? null),
  );
}

// --- Users -----------------------------------------------------------------------

export async function getAdminUsers(filter: {
  role: UserRole | null;
  q?: string;
  page?: number;
}): Promise<{ result: PageResult<AdminUserRow>; adminId: string }> {
  return asAdmin("/admin/users", async (tx, adminId) => ({
    result: await repository.listUsers(tx, {
      role: filter.role,
      q: (filter.q ?? "").trim().slice(0, 100),
      page: page(filter.page),
      pageSize: PAGE_SIZE,
    }),
    adminId,
  }));
}

export async function runAccountAdminCommand(
  input: AccountCommandInput,
): Promise<"suspended" | "reactivated"> {
  await asAdmin("/admin/users", (tx) =>
    repository.setAccountStatus(
      tx,
      input.userId,
      input.action === "suspend" ? "suspended" : "active",
      input.reason ?? null,
    ),
  );
  return input.action === "suspend" ? "suspended" : "reactivated";
}

// --- Bookings --------------------------------------------------------------------

export const ADMIN_BOOKING_TABS = {
  active: ["pending", "confirmed"],
  completed: ["completed"],
  closed: ["canceled", "rejected"],
  all: [],
} as const satisfies Record<string, readonly string[]>;
export type AdminBookingTab = keyof typeof ADMIN_BOOKING_TABS;

export function getAdminBookings(filter: {
  tab: AdminBookingTab;
  q?: string;
  page?: number;
}): Promise<PageResult<AdminBookingRow>> {
  return asAdmin("/admin/bookings", (tx) =>
    repository.listBookings(tx, {
      statuses: ADMIN_BOOKING_TABS[filter.tab],
      q: (filter.q ?? "").trim().slice(0, 100),
      page: page(filter.page),
      pageSize: PAGE_SIZE,
    }),
  );
}

export async function cancelBookingByAdmin(input: AdminBookingCancelInput) {
  try {
    return await cancelBookingAsAdmin(input.bookingId, input.reason ?? null, input.refund ?? null);
  } catch (error) {
    throw mapBookingError(error) ?? error;
  }
}

// --- Finance ---------------------------------------------------------------------

export function getAdminFinance(): Promise<AdminFinance> {
  return asAdmin("/admin/finance", async (tx) => ({
    totals: await repository.ledgerSummary(tx),
    balances: await repository.instructorBalances(tx),
    refunds: await repository.refundsNeedingAttention(tx),
    settlements: await repository.recentSettlements(tx),
  }));
}

export async function recordPayout(input: PayoutInput): Promise<void> {
  await asAdmin("/admin/finance", (tx) =>
    repository.recordPayout(tx, input.instructorId, input.reference, input.notes ?? null),
  );
}

export async function recordInstructorPayment(input: InstructorPaymentInput): Promise<void> {
  await asAdmin("/admin/finance", (tx) =>
    repository.recordInstructorPayment(tx, input.instructorId, input.amount, input.reference),
  );
}

/** Retry: back to processing, then ask the provider again (system scope). */
export async function runRefundCommand(
  input: RefundCommandInput,
): Promise<"retried" | "retry_failed" | "manual"> {
  if (input.action === "manual") {
    await asAdmin("/admin/finance", (tx) =>
      repository.completeRefundManually(tx, input.refundId, input.reference),
    );
    return "manual";
  }
  await asAdmin("/admin/finance", (tx) => repository.retryRefund(tx, input.refundId));
  return (await executeRefund(input.refundId)) === "succeeded" ? "retried" : "retry_failed";
}

// --- Catalog ---------------------------------------------------------------------

export function getAdminCategories(): Promise<AdminCategory[]> {
  return asAdmin("/admin/categories", (tx) => repository.listCategories(tx));
}

export function getAdminGeography(): Promise<{ regions: AdminRegion[]; locations: AdminLocation[] }> {
  return asAdmin("/admin/geography", async (tx) => ({
    regions: await repository.listRegions(tx),
    locations: await repository.listLocations(tx),
  }));
}

const names = (input: { nameAr: string; nameHe?: string | undefined; nameEn?: string | undefined }) =>
  toLocalizedText({ ar: input.nameAr, he: input.nameHe, en: input.nameEn });

export function saveCategory(input: CategoryInput): Promise<string> {
  return asAdmin("/admin/categories", (tx) =>
    repository.saveCategory(tx, {
      id: input.id ?? null,
      slug: input.slug,
      name: names(input),
      description: input.description ? toLocalizedText({ ar: input.description }) : null,
      icon: input.icon,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    }),
  );
}

export function saveRegion(input: RegionInput): Promise<string> {
  return asAdmin(
    "/admin/geography",
    (tx) =>
      repository.saveRegion(tx, {
        id: input.id ?? null,
        slug: input.slug,
        name: names(input),
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      }),
    "region",
  );
}

export function saveLocation(input: LocationInput): Promise<string> {
  return asAdmin("/admin/geography", (tx) =>
    repository.saveLocation(tx, {
      id: input.id ?? null,
      regionId: input.regionId,
      slug: input.slug,
      name: names(input),
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    }),
  );
}

// --- Pricing and settings -------------------------------------------------------

export function getAdminPricing(): Promise<{ plans: AdminPlan[]; addons: AdminAddon[] }> {
  return asAdmin("/admin/pricing", async (tx) => ({
    plans: await repository.listPlans(tx),
    addons: await repository.listAddons(tx),
  }));
}

export async function savePlan(input: PlanInput): Promise<void> {
  await asAdmin("/admin/pricing", (tx) =>
    repository.updatePlan(tx, {
      id: input.id,
      name: names(input),
      description: input.description ? toLocalizedText({ ar: input.description }) : null,
      priceAgorot: input.price,
      maxCourses: input.maxCourses ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    }),
  );
}

export async function saveAddon(input: AddonInput): Promise<void> {
  await asAdmin("/admin/pricing", (tx) =>
    repository.updateAddon(tx, {
      id: input.id,
      name: names(input),
      description: input.description ? toLocalizedText({ ar: input.description }) : null,
      priceAgorot: input.price,
      isActive: input.isActive,
    }),
  );
}

/** Settings as form text, keyed by setting. */
export async function getAdminSettingsForm(): Promise<Record<string, string>> {
  const rows = await asAdmin("/admin/settings", (tx) => repository.listSettings(tx));
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const form: Record<string, string> = {};
  for (const field of SETTING_FIELDS) {
    const value = values.get(field.key);
    if (field.kind === "percent") form[field.key] = typeof value === "number" ? bpsToPercentText(value) : "";
    else if (field.kind === "boolean") form[field.key] = value === true ? "on" : "";
    else if (field.kind === "integerList") form[field.key] = Array.isArray(value) ? value.join(", ") : "";
    else form[field.key] = typeof value === "number" ? String(value) : "";
  }
  return form;
}

/**
 * Validates every setting from the form (config/platform-settings.ts) and
 * saves the changed ones in one transaction. Returns how many changed.
 */
export async function saveSettings(form: Record<string, string | undefined>): Promise<number> {
  const fieldErrors: Record<string, string> = {};
  const parsed: { key: PlatformSettingKey; value: unknown }[] = [];
  for (const field of SETTING_FIELDS) {
    const text = (form[field.key] ?? "").trim();
    let raw: unknown;
    if (field.kind === "boolean") raw = text === "on";
    else if (field.kind === "percent") raw = percentTextToBps(text);
    else if (field.kind === "integerList") raw = parseIntegerList(text);
    else raw = /^\d+$/.test(text) ? Number(text) : null;
    try {
      parsed.push({ key: field.key, value: parsePlatformSetting(field.key, raw) });
    } catch {
      fieldErrors[field.key] = t.settings.invalid;
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError("VALIDATION_FAILED", "Invalid settings", {
      userMessage: t.settings.invalid,
      details: { fieldErrors },
    });
  }
  return asAdmin("/admin/settings", async (tx) => {
    const current = new Map((await repository.listSettings(tx)).map((row) => [row.key, row.value]));
    let changed = 0;
    for (const { key, value } of parsed) {
      if (JSON.stringify(current.get(key)) === JSON.stringify(value)) continue;
      await repository.updateSetting(tx, key, value);
      changed += 1;
    }
    return changed;
  });
}

// --- Audit log -------------------------------------------------------------------

export function getAuditLog(filter: {
  entityType?: string;
  entityId?: string;
  page?: number;
}): Promise<{ result: PageResult<AuditEntry>; entityTypes: string[] }> {
  return asAdmin("/admin/audit", async (tx) => ({
    result: await repository.listAudit(tx, {
      entityType: filter.entityType && /^[a-z_]{1,40}$/.test(filter.entityType) ? filter.entityType : null,
      entityId: filter.entityId && filter.entityId.length <= 100 ? filter.entityId : null,
      page: page(filter.page),
      pageSize: 30,
    }),
    entityTypes: await repository.auditEntityTypes(tx),
  }));
}
