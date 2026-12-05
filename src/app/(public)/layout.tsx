import type { ReactNode } from "react";
import { MAIN_CONTENT_ID, SiteFooter, SiteHeader, SkipLink } from "@/components/layout";
import { primaryNavigation } from "@/config/navigation";

/** Shell for public marketplace pages. */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <SiteHeader navigation={primaryNavigation} />
      <main id={MAIN_CONTENT_ID} className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
