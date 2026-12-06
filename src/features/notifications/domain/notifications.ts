import { getMessages } from "@/i18n";
import type { AppNotification } from "../types";

/**
 * Text of a notification in the reader's language: built from its type and
 * data through the i18n catalog; unknown types fall back to the stored text
 * (written in Arabic by the database when the notification was created).
 */
export function notificationText(notification: Pick<AppNotification, "type" | "title" | "body" | "data">): {
  title: string;
  body: string;
} {
  const render = getMessages().notifications.types[notification.type];
  if (render) {
    const text = render(notification.data);
    if (text.title.trim()) return { title: text.title, body: text.body || (notification.body ?? "") };
  }
  return { title: notification.title, body: notification.body ?? "" };
}

/** In-app path only ("/x", never "//host" or "https://…"), or null. */
export function safeNotificationLink(link: unknown): string | null {
  if (typeof link !== "string") return null;
  return /^\/(?![/\\])/.test(link) ? link : null;
}
