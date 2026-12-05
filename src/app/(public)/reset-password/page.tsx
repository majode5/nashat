import type { Metadata } from "next";
import { Container } from "@/components/layout";
import { Alert, LinkButton } from "@/components/ui";
import { AuthCard, ResetPasswordForm } from "@/features/authentication";
import { hasActiveRecoverySession } from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.resetTitle, robots: { index: false } };

/** Reached from a password-reset e-mail (via /auth/callback). */
export default async function ResetPasswordPage() {
  const t = getMessages().auth;
  const allowed = await hasActiveRecoverySession();
  return (
    <Container>
      <AuthCard title={t.resetTitle} subtitle={allowed ? t.resetSubtitle : undefined}>
        {allowed ? (
          <ResetPasswordForm />
        ) : (
          <div className="grid gap-4">
            <Alert tone="danger">{t.linkInvalid}</Alert>
            <LinkButton href="/forgot-password" variant="outline">
              {t.requestNewLink}
            </LinkButton>
          </div>
        )}
      </AuthCard>
    </Container>
  );
}
