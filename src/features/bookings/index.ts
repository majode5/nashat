/** Public API of the bookings feature (client-safe). */
export {
  BOOKING_PAYMENT_STATUSES,
  BOOKING_STATUSES,
  PAYMENT_OPTIONS,
  ageForCourse,
  ageOn,
  bookingTab,
  holdExpiresAt,
  instructorBookingActions,
  isAgeEligible,
  isOnlineOption,
  parentBookingActions,
  paymentSplit,
  type BookingPaymentStatus,
  type BookingStatus,
  type BookingTab,
  type PaymentOption,
  type UnavailableReason,
} from "./domain/booking";
export type {
  BookableChild,
  BookingAvailability,
  BookingFormData,
  InstructorBooking,
  ParentBooking,
} from "./types";
export { BookingStatusBadge, PaymentStatusBadge } from "./components/booking-badges";
export { BookingCta } from "./components/booking-cta";
export { BookingForm } from "./components/booking-form";
export { InstructorBookingCard } from "./components/instructor-booking-card";
export { ParentBookingCard } from "./components/parent-booking-card";
