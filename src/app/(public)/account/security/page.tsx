import type { Metadata } from "next";
import { Card, CardBody, CardDescription, CardHeader } from "@/components/ui";
import { ChangePasswordForm } from "@/features/authentication";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().account.nav.security };

export default async function SecurityPage() {
  const t = getMessages().account.security;
  await requireUser({ next: "/account/security" });
  return (
    <Card>
      <CardHeader>
        <h1 className="text-lg font-semibold">{t.title}</h1>
        <CardDescription>{t.subtitle}</CardDescription>
      </CardHeader>
      <CardBody>
        <ChangePasswordForm />
      </CardBody>
    </Card>
  );
}
