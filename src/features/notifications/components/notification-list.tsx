import { Bell, ChevronLeft } from "lucide-react";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import { markAllNotificationsReadAction, openNotificationAction } from "../actions/notifications.actions";
import { notificationText } from "../domain/notifications";
import type { AppNotification } from "../types";

const t = getMessages().notifications;

/** Notifications, newest first. Each opens through a form so opening also marks it read. */
export function NotificationList({ notifications }: { notifications: readonly AppNotification[] }) {
  return (
    <ul className="grid gap-2">
      {notifications.map((n) => {
        const text = notificationText(n);
        const unread = n.readAt === null;
        return (
          <li key={n.id}>
            <form action={openNotificationAction}>
              <input type="hidden" name="notificationId" value={n.id} />
              <button
                type="submit"
                className={cn(
                  "flex w-full min-w-0 items-start gap-3 rounded-xl border p-4 text-start transition-colors hover:border-primary-300",
                  unread ? "border-primary-200 bg-primary-50/60" : "border-line bg-surface",
                )}
              >
                <Bell
                  className={cn("mt-0.5 size-5 shrink-0", unread ? "text-primary-700" : "text-ink-muted")}
                  aria-hidden
                />
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className={cn("break-words", unread ? "font-bold" : "font-medium")}>
                    {unread && <span className="sr-only">{t.newLabel}: </span>}
                    {text.title}
                  </span>
                  {text.body && <span className="text-sm break-words text-ink-muted">{text.body}</span>}
                  <time dateTime={n.createdAt} className="text-xs text-ink-muted">
                    {formatDateTime(n.createdAt)}
                  </time>
                </span>
                {n.linkPath && (
                  <ChevronLeft className="mt-0.5 size-5 shrink-0 text-ink-muted ltr:rotate-180" aria-hidden />
                )}
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}

/** "Mark all as read" (a plain form; works without JavaScript). */
export function MarkAllReadButton() {
  return (
    <form action={markAllNotificationsReadAction}>
      <button
        type="submit"
        className="rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-neutral-100"
      >
        {t.markAllRead}
      </button>
    </form>
  );
}
