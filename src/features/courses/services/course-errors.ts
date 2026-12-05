import "server-only";
import { getMessages } from "@/i18n";
import { AppError } from "@/lib/errors";
import { PUBLICATION_ISSUE_FIELD, parseIncompleteError, type PublicationIssue } from "../domain/publication";

const t = getMessages().dashboard.editor;
const required = getMessages().validation.required;

/** Field errors that point the editor at each missing requirement. */
export function issueFieldErrors(issues: readonly PublicationIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = PUBLICATION_ISSUE_FIELD[issue];
    errors[field] ??= issue === "ended" ? t.checklist.issues.ended : required;
  }
  return errors;
}

export function incompleteError(issues: readonly PublicationIssue[]): AppError {
  return new AppError("BUSINESS_RULE_VIOLATION", `Course incomplete: ${issues.join(",")}`, {
    userMessage: t.errors.incomplete,
    details: { fieldErrors: issueFieldErrors(issues), issues },
  });
}

/**
 * Translates the stable error codes raised by the database's course and
 * subscription functions (SQLSTATE P0001/P0002) and constraint violations
 * into user-facing errors. Returns null for anything unexpected.
 */
export function mapCourseDbError(error: unknown): AppError | null {
  const {
    code,
    message = "",
    constraint,
  } = (error ?? {}) as {
    code?: string;
    message?: string;
    constraint?: string;
  };
  const fail = (
    appCode: ConstructorParameters<typeof AppError>[0],
    userMessage: string,
    details?: Record<string, unknown>,
  ) => new AppError(appCode, message || "Course rule violation", { userMessage, details, cause: error });

  if (code === "P0002") return fail("NOT_FOUND", t.errors.notFound);
  if (code === "P0001") {
    const issues = parseIncompleteError(message);
    if (issues) return incompleteError(issues);
    const limit = /^plan_limit_reached:(\d+)$/.exec(message);
    if (limit) return fail("BUSINESS_RULE_VIOLATION", t.errors.planLimit(Number(limit[1])));
    if (message === "subscription_required")
      return fail("BUSINESS_RULE_VIOLATION", t.errors.subscriptionRequired);
    if (message === "instructor_not_approved") return fail("FORBIDDEN", t.errors.instructorNotApproved);
    if (message.startsWith("invalid_transition")) return fail("CONFLICT", t.errors.invalidTransition);
  }
  if (code === "42501") return fail("FORBIDDEN", t.errors.notEditable);
  if (code === "23514" && constraint === "courses_capacity_not_exceeded") {
    return fail("VALIDATION_FAILED", t.errors.capacityBelowBookings, {
      fieldErrors: { capacity: t.errors.capacityBelowBookings },
    });
  }
  if (code === "23514" && constraint === "courses_deposit_below_price") {
    const message = getMessages().bookings.errors.depositTooHigh;
    return fail("VALIDATION_FAILED", message, { fieldErrors: { deposit: message } });
  }
  if (code === "23001" || code === "23503") return fail("CONFLICT", t.errors.hasBookings);
  return null;
}

/** Runs `fn`, rethrowing known database rule violations as AppErrors. */
export async function withCourseErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw mapCourseDbError(error) ?? error;
  }
}
