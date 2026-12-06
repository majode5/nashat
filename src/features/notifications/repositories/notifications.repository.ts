import "server-only";
import type { DbExecutor } from "@/lib/db";
import type { AppNotification } from "../types";

/** Reads run under RLS (own notifications only); writes go through mark_notifications_read. */

export async function listNotifications(tx: DbExecutor, limit = 50): Promise<AppNotification[]> {
  const rows = await tx.query<{
    id: string;
    type: string;
    title: string;
    body: string | null;
    link_path: string | null;
    data: Record<string, unknown> | null;
    read_at: string | null;
    created_at: string;
  }>(
    `select id, type, title, body, link_path, data, read_at, created_at
       from public.notifications
      where user_id = auth.uid()
      order by created_at desc, id desc
      limit $1`,
    [limit],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    linkPath: row.link_path,
    data: row.data ?? {},
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
}

/** Link of one of the caller's notifications (undefined when it is not theirs). */
export async function getNotificationLink(tx: DbExecutor, id: string): Promise<string | null | undefined> {
  const [row] = await tx.query<{ link_path: string | null }>(
    "select link_path from public.notifications where id = $1 and user_id = auth.uid()",
    [id],
  );
  return row ? row.link_path : undefined;
}

export async function countUnread(tx: DbExecutor): Promise<number> {
  const [row] = await tx.query<{ count: number }>(
    "select count(*)::int as count from public.notifications where user_id = auth.uid() and read_at is null",
  );
  return row?.count ?? 0;
}

/** Marks the given notifications (or all when `ids` is null) read; returns how many changed. */
export async function markRead(tx: DbExecutor, ids: readonly string[] | null): Promise<number> {
  const [row] = await tx.query<{ count: number }>(
    "select public.mark_notifications_read($1::uuid[]) as count",
    [ids],
  );
  return row?.count ?? 0;
}
