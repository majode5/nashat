import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { Container } from "@/components/layout";
import { LinkButton } from "@/components/ui";
import { AuthCard } from "@/features/authentication";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.checkEmailTitle, robots: { index: false } };

/** Shown after sign-up when the provider requires e-mail confirmation (Supabase). */
export default function CheckEmailPage() {
  const t = getMessages().auth;
  return (
    <Container>
      <AuthCard title={t.checkEmailTitle}>
        <div className="grid justify-items-center gap-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary-50 text-primary-700">
            <MailCheck className="size-7" aria-hidden />
          </span>
          <p>{t.checkEmailBody}</p>
          <p className="text-sm text-ink-muted">{t.checkEmailSpam}</p>
          <LinkButton href="/login" variant="outline">
            {t.backToLogin}
          </LinkButton>
        </div>
      </AuthCard>
    </Container>
  );
}
