import { brandConfig } from "@/config/brand";
import { getMessages } from "@/i18n";
import { Logo } from "@/components/shared/logo";
import { Container } from "./container";

/** Site-wide footer. */
export function SiteFooter() {
  const t = getMessages().layout;
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-2">
          <Logo size="sm" />
          <p className="max-w-sm text-sm text-ink-muted">{brandConfig.tagline}</p>
        </div>
        <p className="text-sm text-ink-subtle">{t.footerRights(year, brandConfig.name.primary)}</p>
      </Container>
    </footer>
  );
}
