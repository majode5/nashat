import "server-only";
import { requireUser } from "@/features/authentication/server";
import { withScope } from "@/lib/db";
import { safeNotificationLink } from "../domain/notifications";
import * as repository from "../repositories/notifications.repository";
import type { AppNotification } from "../types";

/**
 * In-app notifications. They are created by database triggers and jobs
 * (migration 20261211000100); users only read them and mark them read.
 */

export async function getMyNotifications(
  next = "/notifications",
): Promise<{ notifications: AppNotification[]; unread: number }> {
  const user = await requireUser({ next });
  return withScope({ kind: "user", userId: user.id }, async (tx) => ({
    notifications: await repository.listNotifications(tx),
    unread: await repository.countUnread(tx),
  }));
}

/** Unread notifications of a signed-in user (header badge). `userId` comes from the session. */
export function countMyUnreadNotifications(userId: string): Promise<number> {
  return withScope({ kind: "user", userId }, (tx) => repository.countUnread(tx));
}

export async function markAllNotificationsRead(): Promise<number> {
  const user = await requireUser({ next: "/notifications" });
  return withScope({ kind: "user", userId: user.id }, (tx) => repository.markRead(tx, null));
}

/** Marks one notification read and returns where it leads (its in-app link, or the list). */
export async function openNotification(id: string): Promise<string> {
  const user = await requireUser({ next: "/notifications" });
  return withScope({ kind: "user", userId: user.id }, async (tx) => {
    const link = await repository.getNotificationLink(tx, id);
    if (link === undefined) return "/notifications";
    await repository.markRead(tx, [id]);
    return safeNotificationLink(link) ?? "/notifications";
  });
}
