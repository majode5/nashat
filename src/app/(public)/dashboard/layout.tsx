import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/layout";
import { Badge } from "@/components/ui";
import { getCurrentUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { AccountNav, type AccountNavItem } from "../account/_components/account-nav";

export const metadata: Metadata = {
  title: { default: getMessages().dashboard.title, template: `%s | ${getMessages().dashboard.title}` },
  robots: { index: false },
};

/**
 * Instructor dashboard shell (navigation only). Each page and Server Action
 * authorizes the caller itself with requireUser({ roles: ["instructor"] }).
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const t = getMessages();
  const user = await getCurrentUser();
  if (user?.role !== "instructor") return <Container className="py-8">{children}</Container>;

  const items: AccountNavItem[] = [
    { href: "/dashboard", label: t.dashboard.nav.overview },
    { href: "/dashboard/courses", label: t.dashboard.nav.courses, matchNested: true },
    { href: "/dashboard/bookings", label: t.dashboard.nav.bookings },
    { href: "/dashboard/messages", label: t.messaging.title, matchNested: true },
    { href: "/dashboard/reviews", label: t.reviewing.instructor.title },
    { href: "/dashboard/finance", label: t.dashboard.nav.finance },
    { href: "/dashboard/subscription", label: t.dashboard.nav.subscription },
    { href: "/account/instructor", label: t.dashboard.nav.profile },
  ];

  return (
    <Container className="grid grid-cols-1 gap-6 py-8 sm:py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <aside className="grid min-w-0 grid-cols-1 content-start gap-4">
        <div className="grid gap-1">
          <p className="text-sm text-ink-muted">{t.dashboard.title}</p>
          <p className="truncate text-lg font-bold">{user.fullName}</p>
          {user.isDemo && (
            <div>
              <Badge tone="warning">{t.common.demoBadge}</Badge>
            </div>
          )}
        </div>
        <AccountNav items={items} label={t.dashboard.nav.label} />
      </aside>
      <div className="min-w-0">{children}</div>
    </Container>
  );
}
