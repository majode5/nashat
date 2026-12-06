import "server-only";

/** Server-only API of the administration feature. */
export {
  ADMIN_BOOKING_TABS,
  PAGE_SIZE as ADMIN_PAGE_SIZE,
  getAdminBookings,
  getAdminCategories,
  getAdminCourse,
  getAdminCourses,
  getAdminFinance,
  getAdminGeography,
  getAdminInstructor,
  getAdminInstructors,
  getAdminOverview,
  getAdminPricing,
  getAdminSettingsForm,
  getAdminUsers,
  getAuditLog,
  mapAdminError,
  type AdminBookingTab,
} from "./services/admin.service";
export * as adminRepository from "./repositories/admin.repository";
