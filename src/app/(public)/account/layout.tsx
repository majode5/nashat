import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/layout";
import { Badge } from "@/components/ui";
import { getCurrentUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { AccountNav, type AccountNavItem } from "./_components/account-nav";

export const metadata: Metadata = {
  title: { default: getMessages().account.title, template: `%s | ${getMessages().account.title}` },
  robots: { index: false },
};

/**
 * Account area shell (navigation only). Authorization happens in each page
 * and Server Action through requireUser(); a layout is never the gate.
 */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const t = getMessages().account;
  const user = await getCurrentUser();
  if (!user) return <Container className="py-8">{children}</Container>;

  const items: AccountNavItem[] = [
    { href: "/account", label: t.nav.profile },
    ...(user.role === "parent"
      ? [
          { href: "/account/bookings", label: t.nav.bookings, matchNested: true },
          { href: "/account/messages", label: getMessages().messaging.title, matchNested: true },
          { href: "/account/children", label: t.nav.children },
        ]
      : []),
    ...(user.role === "instructor"
      ? [
          { href: "/account/instructor", label: t.nav.instructorProfile },
          { href: "/dashboard", label: getMessages().dashboard.title },
        ]
      : []),
    { href: "/account/security", label: t.nav.security },
  ];

  return (
    <Container className="grid grid-cols-1 gap-6 py-8 sm:py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <aside className="grid min-w-0 grid-cols-1 content-start gap-4">
        <div className="grid gap-1">
          <p className="text-sm text-ink-muted">{t.title}</p>
          <p className="truncate text-lg font-bold">{user.fullName}</p>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="primary">{t.roles[user.role]}</Badge>
            {user.isDemo && <Badge tone="warning">{getMessages().common.demoBadge}</Badge>}
          </div>
        </div>
        <AccountNav items={items} label={t.sectionsNav} />
      </aside>
      <div className="min-w-0">{children}</div>
    </Container>
  );
}
