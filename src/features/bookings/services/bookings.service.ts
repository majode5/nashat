import "server-only";
import { requireUser, setMyPhone } from "@/features/authentication/server";
import { getPublicCourse } from "@/features/courses/server";
import { getMyChildren } from "@/features/parents/server";
import {
  beginOnlinePayment,
  executeRefund,
  isOnlinePaymentAvailable,
  mapPaymentError,
} from "@/features/payments/server";
import { getMessages } from "@/i18n";
import { withPublicScope, withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { consumeRateLimit, type RateLimitRule } from "@/lib/rate-limit";
import { getPublicSetting } from "@/lib/settings";
import { formatPrice, todayIsoDate } from "@/utils/format";
import { ageForCourse, instructorBookingActions, isAgeEligible, isOnlineOption } from "../domain/booking";
import * as repository from "../repositories/bookings.repository";
import type { BookingAvailability, BookingFormData, InstructorBooking, ParentBooking } from "../types";
import type { CreateBookingInput, InstructorCommandInput } from "../validators/booking";

/**
 * Booking use cases. The database functions enforce every rule (seats, ages,
 * options, transitions); this layer checks the caller's role, maps error
 * codes to Arabic messages and hands online payments to the payments feature.
 */
const t = getMessages().bookings;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const BOOKING_RATE_LIMIT: RateLimitRule = { name: "booking:user", limit: 10, windowSeconds: 10 * 60 };

export function mapBookingError(error: unknown): AppError | null {
  const paymentError = mapPaymentError(error);
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  const fail = (userMessage: string, field?: string) =>
    new AppError("BUSINESS_RULE_VIOLATION", message || "Booking rule violation", {
      userMessage,
      details: field ? { fieldErrors: { [field]: userMessage } } : undefined,
      cause: error,
    });
  if (code === "P0002") {
    return message === "child_not_found" ? fail(t.errors.chooseChild, "childId") : fail(t.errors.notFound);
  }
  if (code === "42501") return new AppError("FORBIDDEN", message, { userMessage: t.errors.notAllowed });
  if (code !== "P0001") return paymentError;

  const unavailable = /^booking_unavailable:(\w+)$/.exec(message);
  if (unavailable) {
    const reason = unavailable[1] as keyof typeof t.unavailable;
    return fail(t.unavailable[reason] ?? t.unavailable.not_listed);
  }
  const refund = /^invalid_refund_amount:(\d+)$/.exec(message);
  if (refund) return fail(t.errors.refundTooHigh(formatPrice(Number(refund[1]))), "refund");
  if (message.startsWith("invalid_booking_transition")) return fail(t.errors.invalidTransition);

  const messages: Record<string, [string, string?]> = {
    parent_required: [t.errors.parentOnly],
    phone_required: [t.errors.phoneRequired, "phone"],
    child_age_mismatch: [t.errors.childAge, "childId"],
    already_booked: [t.errors.alreadyBooked, "childId"],
    payment_option_unavailable: [t.errors.chooseOption, "option"],
    idempotency_conflict: [t.errors.generic],
  };
  const known = messages[message];
  return known ? fail(known[0], known[1]) : paymentError;
}

async function withBookingErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw mapBookingError(error) ?? error;
  }
}

function asUser<T>(userId: string, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  return withBookingErrors(() => withScope({ kind: "user", userId }, fn));
}

/** Online options are offered only when a payment provider is configured. */
function withConfiguredOptions(availability: BookingAvailability): BookingAvailability {
  if (isOnlinePaymentAvailable() || !availability.available) return availability;
  const options = availability.options.filter((option) => !isOnlineOption(option));
  return options.length > 0
    ? { ...availability, options }
    : { ...availability, available: false, reason: "disabled", options: [] };
}

// --- Public --------------------------------------------------------------------

/** Whether the course can be booked now (course page). */
export async function getCourseBookingAvailability(courseId: string): Promise<BookingAvailability> {
  return withConfiguredOptions(await withPublicScope((tx) => repository.getAvailability(tx, courseId)));
}

// --- Parents -------------------------------------------------------------------

/** Everything the booking form needs; null when the course doesn't exist (publicly). */
export async function getBookingForm(courseId: string): Promise<BookingFormData | null> {
  const user = await requireUser({ roles: ["parent"], next: `/courses/${courseId}/book` });
  if (!UUID.test(courseId)) return null;
  const course = await getPublicCourse(courseId);
  if (!course) return null;
  const [children, availability, booked] = await Promise.all([
    getMyChildren(),
    getCourseBookingAvailability(courseId),
    asUser(user.id, (tx) => repository.bookedChildIds(tx, courseId)),
  ]);
  const today = todayIsoDate();
  return {
    course: {
      id: course.id,
      title: course.title,
      startDate: course.startDate,
      minAge: course.minAge,
      maxAge: course.maxAge,
      instructorName: course.instructor.name,
    },
    availability,
    children: children.map((child) => {
      const age = ageForCourse(child.birthDate, course.startDate, today);
      return {
        id: child.id,
        firstName: child.firstName,
        age,
        eligible: isAgeEligible(age, course.minAge, course.maxAge),
        alreadyBooked: booked.has(child.id),
      };
    }),
    phone: user.phone,
    isDemo: course.isDemo,
  };
}

export interface BookCourseResult {
  bookingId: string;
  /** Where to send the parent next: the payment page, or the booking itself. */
  redirectTo: string;
}

/**
 * Books the course for a child. Online options continue to the payment
 * provider; the seat is held for bookings.payment_hold_minutes meanwhile.
 */
export async function bookCourse(courseId: string, input: CreateBookingInput): Promise<BookCourseResult> {
  const user = await requireUser({ roles: ["parent"], next: `/courses/${courseId}/book` });
  if (!(await consumeRateLimit(BOOKING_RATE_LIMIT, user.id))) {
    throw new AppError("RATE_LIMITED", "Too many bookings", { userMessage: t.errors.rateLimited });
  }
  if (isOnlineOption(input.option) && !isOnlinePaymentAvailable()) {
    throw new AppError("BUSINESS_RULE_VIOLATION", "Online payment unavailable", {
      userMessage: t.errors.chooseOption,
      details: { fieldErrors: { option: t.errors.chooseOption } },
    });
  }
  if (!user.phone) {
    if (!input.phone) {
      throw new AppError("VALIDATION_FAILED", "Phone required", {
        userMessage: t.errors.phoneRequired,
        details: { fieldErrors: { phone: t.errors.phoneRequired } },
      });
    }
    await setMyPhone(input.phone);
  }

  const bookingId = await asUser(user.id, (tx) =>
    repository.createBooking(tx, {
      courseId,
      childId: input.childId,
      option: input.option,
      notes: input.notes ?? null,
      idempotencyKey: input.idempotencyKey,
    }),
  );
  const bookingPath = `/account/bookings/${bookingId}`;
  if (!isOnlineOption(input.option)) return { bookingId, redirectTo: `${bookingPath}?done=booked` };

  try {
    return { bookingId, redirectTo: await beginOnlinePayment(bookingId, input.method) };
  } catch (error) {
    // The booking exists and holds the seat; the parent can retry paying from its page.
    console.error(error);
    return { bookingId, redirectTo: `${bookingPath}?payment=error` };
  }
}

export async function getMyBookings(): Promise<ParentBooking[]> {
  const user = await requireUser({ roles: ["parent"], next: "/account/bookings" });
  const holdMinutes = await getPublicSetting("bookings.payment_hold_minutes");
  return asUser(user.id, (tx) => repository.listParentBookings(tx, holdMinutes));
}

export async function getMyBooking(bookingId: string): Promise<ParentBooking | null> {
  const user = await requireUser({ roles: ["parent"], next: `/account/bookings/${bookingId}` });
  if (!UUID.test(bookingId)) return null;
  const holdMinutes = await getPublicSetting("bookings.payment_hold_minutes");
  const [booking] = await asUser(user.id, (tx) => repository.listParentBookings(tx, holdMinutes, bookingId));
  return booking ?? null;
}

/** Pays an unpaid online booking (again); returns the payment page URL. */
export async function payMyBooking(bookingId: string, method: "card" | "bit"): Promise<string> {
  if (!isOnlinePaymentAvailable()) {
    throw new AppError("BUSINESS_RULE_VIOLATION", "Online payment unavailable", {
      userMessage: t.errors.chooseOption,
    });
  }
  return withBookingErrors(() => beginOnlinePayment(bookingId, method));
}

/** Cancels the parent's own booking while it is still pending (nothing paid). */
export async function cancelMyBooking(bookingId: string): Promise<void> {
  const user = await requireUser({ roles: ["parent"], next: `/account/bookings/${bookingId}` });
  await asUser(user.id, (tx) => repository.cancelBooking(tx, bookingId, null, null));
}

// --- Instructors ---------------------------------------------------------------

export async function getInstructorBookings(courseId?: string): Promise<InstructorBooking[]> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard/bookings" });
  const filter = courseId && UUID.test(courseId) ? { courseId } : {};
  return asUser(user.id, (tx) => repository.listInstructorBookings(tx, user.id, filter));
}

export async function getInstructorBookingCourses(): Promise<{ id: string; title: string; count: number }[]> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard/bookings" });
  return asUser(user.id, (tx) => repository.instructorBookedCourses(tx, user.id));
}

export async function getInstructorBookingCounts(): Promise<{ pending: number; confirmed: number }> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard" });
  return asUser(user.id, (tx) => repository.countActiveBookings(tx, user.id));
}

export type InstructorCommandOutcome =
  "confirmed" | "rejected" | "canceled" | "refunded" | "refund_failed" | "paid";

/** Confirm / reject / cancel (with refund) / record money received. */
export async function runInstructorCommand(input: InstructorCommandInput): Promise<InstructorCommandOutcome> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard/bookings" });
  const [booking] = await asUser(user.id, (tx) =>
    repository.listInstructorBookings(tx, user.id, { bookingId: input.bookingId }),
  );
  if (!booking) throw new AppError("NOT_FOUND", "Booking not found", { userMessage: t.errors.notFound });
  const allowed = instructorBookingActions(booking);
  const invalid = () =>
    new AppError("CONFLICT", "Invalid booking transition", { userMessage: t.errors.invalidTransition });

  switch (input.command) {
    case "confirm":
      if (!allowed.confirm) throw invalid();
      await asUser(user.id, (tx) => repository.confirmBooking(tx, booking.id));
      return "confirmed";
    case "reject":
      if (!allowed.reject) throw invalid();
      await asUser(user.id, (tx) => repository.rejectBooking(tx, booking.id, input.reason ?? null));
      return "rejected";
    case "record_payment":
      if (!allowed.recordCash && !allowed.recordBalance) throw invalid();
      await asUser(user.id, (tx) => repository.recordOfflinePayment(tx, booking.id));
      return "paid";
    case "cancel": {
      if (!allowed.cancel) throw invalid();
      const refundId = await asUser(user.id, (tx) =>
        repository.cancelBooking(tx, booking.id, input.reason ?? null, input.refund ?? null),
      );
      if (!refundId) return "canceled";
      return (await executeRefund(refundId)) === "succeeded" ? "refunded" : "refund_failed";
    }
  }
}

// --- Administrators --------------------------------------------------------------

/**
 * An administrator cancels any pending or confirmed booking (cancel_booking()
 * allows admins), optionally refunding up to what was paid online.
 */
export async function cancelBookingAsAdmin(
  bookingId: string,
  reason: string | null,
  refundAgorot: number | null,
): Promise<"canceled" | "refunded" | "refund_failed"> {
  const user = await requireUser({ roles: ["admin"], next: "/admin/bookings" });
  const refundId = await asUser(user.id, (tx) =>
    repository.cancelBooking(tx, bookingId, reason, refundAgorot),
  );
  if (!refundId) return "canceled";
  return (await executeRefund(refundId)) === "succeeded" ? "refunded" : "refund_failed";
}
