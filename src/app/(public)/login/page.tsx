import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/layout";
import { Alert } from "@/components/ui";
import { AuthCard, LoginForm, safeRedirectPath } from "@/features/authentication";
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  demoLoginAvailable,
  getCurrentUser,
} from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.loginTitle, robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().auth;
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const next = rawNext ? safeRedirectPath(rawNext) : undefined;

  if (await getCurrentUser()) redirect(next ?? "/account");

  const showDemo = demoLoginAvailable();
  const demoRoleLabel = { parent: t.demoParent, instructor: t.demoInstructor, admin: t.demoAdmin } as const;

  return (
    <Container>
      <AuthCard
        title={t.loginTitle}
        subtitle={t.loginSubtitle}
        footer={
          <>
            {t.noAccount}{" "}
            <Link href="/register" className="font-semibold text-primary-700 hover:underline">
              {t.createAccount}
            </Link>
          </>
        }
      >
        {params.signedOut === "1" && <Alert tone="success">{t.signedOutNotice}</Alert>}
        {params.error === "link" && <Alert tone="danger">{t.linkInvalid}</Alert>}
        <LoginForm next={next} />
        {showDemo && (
          <Alert tone="info" title={t.demoAccountsTitle}>
            <ul className="grid gap-0.5" dir="ltr">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email} className="text-end">
                  <span className="font-mono text-xs">{account.email}</span>{" "}
                  <span dir="rtl">({demoRoleLabel[account.role]})</span>
                </li>
              ))}
            </ul>
            <p className="mt-1">
              {t.demoAccountsBody}{" "}
              <bdi dir="ltr" className="font-mono whitespace-nowrap">
                {DEMO_PASSWORD}
              </bdi>
            </p>
          </Alert>
        )}
      </AuthCard>
    </Container>
  );
}
