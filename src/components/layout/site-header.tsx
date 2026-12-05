import { Menu } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { NavigationItem } from "@/config/navigation";
import { getMessages } from "@/i18n";
import { Logo } from "@/components/shared/logo";
import { Container } from "./container";

export interface SiteHeaderProps {
  navigation: readonly NavigationItem[];
  /** Slot for account controls (added with authentication in Stage 3). */
  actions?: ReactNode;
}

/**
 * Sticky top bar. Navigation entries are passed in (from src/config/navigation),
 * so the header never renders links to pages that do not exist.
 */
export function SiteHeader({ navigation, actions }: SiteHeaderProps) {
  const t = getMessages().layout;
  const hasNavigation = navigation.length > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-surface/90 backdrop-blur-md">
      <Container className="flex h-16 items-center gap-6">
        <Logo href="/" size="sm" />

        {hasNavigation && (
          <nav aria-label={t.mainNavigation} className="hidden md:block">
            <ul className="flex items-center gap-1">
              {navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-neutral-100 hover:text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="ms-auto flex items-center gap-2">
          {actions}
          {hasNavigation && (
            // Native disclosure: works without JavaScript.
            <details className="group relative md:hidden">
              <summary
                className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg hover:bg-neutral-100 [&::-webkit-details-marker]:hidden"
                aria-label={t.openMenu}
              >
                <Menu className="size-5" aria-hidden />
              </summary>
              <nav
                aria-label={t.mainNavigation}
                className="absolute end-0 top-12 w-56 rounded-xl border border-line bg-surface p-2 shadow-raised"
              >
                <ul className="grid">
                  {navigation.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="block rounded-md px-3 py-2.5 text-sm hover:bg-neutral-100"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          )}
        </div>
      </Container>
    </header>
  );
}
