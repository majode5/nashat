import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout";
import { Alert } from "@/components/ui";
import { AuthCard, ForgotPasswordForm } from "@/features/authentication";
import { emailsArePrinted } from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.forgotTitle, robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().auth;
  const params = await searchParams;
  return (
    <Container>
      <AuthCard
        title={t.forgotTitle}
        subtitle={t.forgotSubtitle}
        footer={
          <Link href="/login" className="font-semibold text-primary-700 hover:underline">
            {t.backToLogin}
          </Link>
        }
      >
        {params.error === "link" && <Alert tone="danger">{t.linkInvalid}</Alert>}
        <ForgotPasswordForm printsEmails={emailsArePrinted()} />
      </AuthCard>
    </Container>
  );
}
