"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";

export interface AccountNavItem {
  href: string;
  label: string;
  /** Also highlight the item on nested pages (e.g. /dashboard/courses/…). */
  matchNested?: boolean;
}

/** Account sections: a scrollable tab row on mobile, a sidebar on desktop. */
export function AccountNav({ items, label }: { items: readonly AccountNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label}>
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:px-0">
        {items.map((item) => {
          const active =
            pathname === item.href || (item.matchNested === true && pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-lg px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-primary-50 text-primary-800"
                    : "text-ink-muted hover:bg-neutral-100 hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
