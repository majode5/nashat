/**
 * Booking rules shared by the UI and services (pure functions). The database
 * enforces every rule again (create_booking, confirm/reject/cancel_booking);
 * these copies decide which actions to OFFER and explain amounts.
 */
export const BOOKING_STATUSES = ["pending", "confirmed", "rejected", "canceled", "completed"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "deposit_paid",
  "paid",
  "partially_refunded",
  "refunded",
] as const;
export type BookingPaymentStatus = (typeof BOOKING_PAYMENT_STATUSES)[number];

export const PAYMENT_OPTIONS = ["full_online", "deposit_online", "cash"] as const;
export type PaymentOption = (typeof PAYMENT_OPTIONS)[number];

export const ONLINE_PAYMENT_OPTIONS: readonly PaymentOption[] = ["full_online", "deposit_online"];

/** Reasons a course can't be booked (course_booking_options). */
export const UNAVAILABLE_REASONS = ["not_listed", "disabled", "addon_inactive", "full"] as const;
export type UnavailableReason = (typeof UNAVAILABLE_REASONS)[number];

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (list as readonly string[]).includes(value);

export const isBookingStatus = (value: unknown): value is BookingStatus => isOneOf(BOOKING_STATUSES, value);
export const isBookingPaymentStatus = (value: unknown): value is BookingPaymentStatus =>
  isOneOf(BOOKING_PAYMENT_STATUSES, value);
export const isPaymentOption = (value: unknown): value is PaymentOption => isOneOf(PAYMENT_OPTIONS, value);
export const isUnavailableReason = (value: unknown): value is UnavailableReason =>
  isOneOf(UNAVAILABLE_REASONS, value);

export const isOnlineOption = (option: PaymentOption): boolean => ONLINE_PAYMENT_OPTIONS.includes(option);

/** Whole years of age on a date (ISO yyyy-mm-dd strings). */
export function ageOn(birthDate: string, onDate: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [number, number, number];
  const [y, m, d] = onDate.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/**
 * The child's age that counts for a course: at its start, or today when it
 * already started (same rule as create_booking()).
 */
export function ageForCourse(birthDate: string, courseStart: string, today: string): number {
  return ageOn(birthDate, courseStart > today ? courseStart : today);
}

export function isAgeEligible(age: number, minAge: number, maxAge: number): boolean {
  return age >= minAge && age <= maxAge;
}

/** How the price splits between the platform (online) and the instructor (in person). */
export function paymentSplit(
  option: PaymentOption,
  priceAgorot: number,
  depositAgorot: number | null,
): { onlineAgorot: number; offlineAgorot: number } {
  if (option === "full_online") return { onlineAgorot: priceAgorot, offlineAgorot: 0 };
  if (option === "deposit_online" && depositAgorot !== null) {
    return { onlineAgorot: depositAgorot, offlineAgorot: priceAgorot - depositAgorot };
  }
  return { onlineAgorot: 0, offlineAgorot: priceAgorot };
}

/** When an unpaid online booking stops holding its seat. */
export function holdExpiresAt(createdAt: string | Date, holdMinutes: number): Date {
  return new Date(new Date(createdAt).getTime() + holdMinutes * 60_000);
}

export interface BookingState {
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  paymentOption: PaymentOption;
}

const notYetPaid = (b: BookingState) => b.paymentStatus === "unpaid" || b.paymentStatus === "pending";

/** What a parent may do with their booking. */
export function parentBookingActions(b: BookingState & { holdExpiresAt: Date | null }, now: Date) {
  const awaitingOnlinePayment = b.status === "pending" && isOnlineOption(b.paymentOption) && notYetPaid(b);
  return {
    pay: awaitingOnlinePayment && b.holdExpiresAt !== null && b.holdExpiresAt > now,
    cancel: b.status === "pending" && notYetPaid(b),
  };
}

/** What the course's instructor may do with a booking. */
export function instructorBookingActions(b: BookingState) {
  return {
    confirm: b.status === "pending" && b.paymentOption === "cash",
    reject: b.status === "pending" && notYetPaid(b),
    cancel: b.status === "confirmed" || (b.status === "pending" && b.paymentOption === "cash"),
    recordCash:
      (b.status === "pending" || b.status === "confirmed") &&
      b.paymentOption === "cash" &&
      b.paymentStatus === "unpaid",
    recordBalance:
      b.status === "confirmed" && b.paymentOption === "deposit_online" && b.paymentStatus === "deposit_paid",
  };
}

/** Which tab of the instructor's list a booking belongs to. */
export type BookingTab = "pending" | "confirmed" | "completed" | "closed";
export function bookingTab(status: BookingStatus): BookingTab {
  if (status === "pending") return "pending";
  if (status === "confirmed") return "confirmed";
  if (status === "completed") return "completed";
  return "closed";
}
