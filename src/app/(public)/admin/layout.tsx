import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/layout";
import { getCurrentUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { AccountNav, type AccountNavItem } from "../account/_components/account-nav";

export const metadata: Metadata = {
  title: { default: getMessages().admin.title, template: `%s | ${getMessages().admin.title}` },
  robots: { index: false },
};

/**
 * Administration shell (navigation only). Every page and Server Action
 * authorizes the caller itself (requireUser({ roles: ["admin"] })), and the
 * database refuses admin_* functions to anyone else.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const t = getMessages().admin;
  const user = await getCurrentUser();
  if (user?.role !== "admin") return <Container className="py-8">{children}</Container>;

  const items: AccountNavItem[] = [
    { href: "/admin", label: t.nav.overview },
    { href: "/admin/instructors", label: t.nav.instructors, matchNested: true },
    { href: "/admin/courses", label: t.nav.courses, matchNested: true },
    { href: "/admin/bookings", label: t.nav.bookings },
    { href: "/admin/finance", label: t.nav.finance },
    { href: "/admin/users", label: t.nav.users },
    { href: "/admin/reviews", label: t.nav.reviews },
    { href: "/admin/messages", label: t.nav.messages, matchNested: true },
    { href: "/admin/categories", label: t.nav.categories, matchNested: true },
    { href: "/admin/geography", label: t.nav.geography, matchNested: true },
    { href: "/admin/pricing", label: t.nav.pricing },
    { href: "/admin/settings", label: t.nav.settings },
    { href: "/admin/audit", label: t.nav.audit },
  ];

  return (
    <Container className="grid grid-cols-1 gap-6 py-8 sm:py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <aside className="grid min-w-0 grid-cols-1 content-start gap-4">
        <div className="grid gap-1">
          <p className="text-sm text-ink-muted">{t.title}</p>
          <p className="truncate text-lg font-bold">{user.fullName}</p>
        </div>
        <AccountNav items={items} label={t.nav.label} />
      </aside>
      <div className="min-w-0">{children}</div>
    </Container>
  );
}
