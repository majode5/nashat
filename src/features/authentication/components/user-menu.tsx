import { ChevronDown, ClipboardList, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { Avatar, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import { signOutAction } from "../actions/auth.actions";
import type { CurrentUser } from "../types";

/**
 * Header account controls. Visitors get sign-in / sign-up links; signed-in
 * users get a disclosure menu (native <details>, works without JavaScript).
 */
export function UserMenu({ user }: { user: Pick<CurrentUser, "fullName" | "role"> | null }) {
  const t = getMessages();

  if (!user) {
    return (
      <div className="flex items-center gap-1.5">
        <LinkButton href="/login" variant="ghost" size="sm">
          {t.auth.signIn}
        </LinkButton>
        <LinkButton href="/register" size="sm" className="hidden sm:inline-flex">
          {t.auth.signUp}
        </LinkButton>
      </div>
    );
  }

  return (
    <details className="relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-neutral-100 [&::-webkit-details-marker]:hidden"
        aria-label={`${t.auth.accountMenu}: ${user.fullName}`}
      >
        <Avatar name={user.fullName} size="sm" decorative />
        <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">{user.fullName}</span>
        <ChevronDown className="size-4 text-ink-subtle" aria-hidden />
      </summary>
      <div className="absolute end-0 top-12 z-50 w-60 rounded-xl border border-line bg-surface p-2 shadow-raised">
        <div className="border-b border-line px-3 pt-1 pb-2.5">
          <p className="truncate font-semibold">{user.fullName}</p>
          <p className="text-xs text-ink-muted">{t.account.roles[user.role]}</p>
        </div>
        <ul className="grid pt-1.5">
          <li>
            <Link
              href="/account"
              className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm hover:bg-neutral-100"
            >
              <UserRound className="size-4" aria-hidden />
              {t.auth.myAccount}
            </Link>
          </li>
          {user.role === "parent" && (
            <li>
              <Link
                href="/account/bookings"
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm hover:bg-neutral-100"
              >
                <ClipboardList className="size-4" aria-hidden />
                {t.account.nav.bookings}
              </Link>
            </li>
          )}
          {user.role === "instructor" && (
            <li>
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm hover:bg-neutral-100"
              >
                <LayoutDashboard className="size-4" aria-hidden />
                {t.dashboard.title}
              </Link>
            </li>
          )}
          {user.role === "admin" && (
            <li>
              <Link
                href="/admin"
                className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm hover:bg-neutral-100"
              >
                <ShieldCheck className="size-4" aria-hidden />
                {t.admin.title}
              </Link>
            </li>
          )}
          <li>
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-start text-sm text-danger hover:bg-danger-soft"
              >
                <LogOut className="size-4" aria-hidden />
                {t.auth.signOut}
              </button>
            </form>
          </li>
        </ul>
      </div>
    </details>
  );
}
