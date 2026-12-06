import "server-only";

/** Server-only API of the bookings feature. */
export {
  BOOKING_RATE_LIMIT,
  bookCourse,
  cancelBookingAsAdmin,
  cancelMyBooking,
  getBookingForm,
  getCourseBookingAvailability,
  getInstructorBookingCounts,
  getInstructorBookingCourses,
  getInstructorBookings,
  getMyBooking,
  getMyBookings,
  mapBookingError,
  payMyBooking,
  runInstructorCommand,
  type BookCourseResult,
  type InstructorCommandOutcome,
} from "./services/bookings.service";
export * as bookingsRepository from "./repositories/bookings.repository";
