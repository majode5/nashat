import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { Container } from "@/components/layout";
import { Alert, EmptyState } from "@/components/ui";
import { MarkAllReadButton, NotificationList } from "@/features/notifications";
import { getMyNotifications } from "@/features/notifications/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().notifications.title, robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().notifications;
  const { notifications, unread } = await getMyNotifications("/notifications");
  const query = await searchParams;

  return (
    <Container className="grid max-w-3xl grid-cols-1 gap-6 py-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <p className="text-ink-muted">{t.subtitle}</p>
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </header>
      {query.done === "read" && <Alert tone="success">{t.markedRead}</Alert>}
      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title={t.empty} />
      ) : (
        <NotificationList notifications={notifications} />
      )}
    </Container>
  );
}
