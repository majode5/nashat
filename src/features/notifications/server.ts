import "server-only";

/** Server-only API of the notifications feature. */
export {
  countMyUnreadNotifications,
  getMyNotifications,
  markAllNotificationsRead,
  openNotification,
} from "./services/notifications.service";
export * as notificationsRepository from "./repositories/notifications.repository";
