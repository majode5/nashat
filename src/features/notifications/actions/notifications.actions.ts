"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { markAllNotificationsRead, openNotification } from "../services/notifications.service";

/** Opens a notification: marks it read, then follows its in-app link. Works without JavaScript. */
export async function openNotificationAction(formData: FormData): Promise<void> {
  const parsed = z.uuid().safeParse(formData.get("notificationId"));
  const destination = parsed.success ? await openNotification(parsed.data) : "/notifications";
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function markAllNotificationsReadAction(): Promise<void> {
  await markAllNotificationsRead();
  revalidatePath("/", "layout");
  redirect("/notifications?done=read");
}
