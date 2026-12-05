import type { ReactNode } from "react";
import { MAIN_CONTENT_ID, SiteFooter, SiteHeader, SkipLink } from "@/components/layout";
import { primaryNavigation } from "@/config/navigation";
import { UserMenu } from "@/features/authentication";
import { getCurrentUser } from "@/features/authentication/server";

/**
 * Shell for public marketplace pages. The current user is only used for the
 * header menu; every protected page checks authorization itself.
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      <SkipLink />
      <SiteHeader
        navigation={primaryNavigation}
        actions={<UserMenu user={user ? { fullName: user.fullName, role: user.role } : null} />}
      />
      <main id={MAIN_CONTENT_ID} className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
