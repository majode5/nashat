import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/layout";
import { AuthCard, RegisterForm } from "@/features/authentication";
import { getCurrentUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { getCityOptions } from "../_components/city-options";

export const metadata: Metadata = { title: getMessages().auth.registerTitle, robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().auth;
  if (await getCurrentUser()) redirect("/account");
  const [params, cities] = await Promise.all([searchParams, getCityOptions()]);

  return (
    <Container>
      <AuthCard
        title={t.registerTitle}
        subtitle={t.registerSubtitle}
        footer={
          <>
            {t.haveAccount}{" "}
            <Link href="/login" className="font-semibold text-primary-700 hover:underline">
              {t.loginTitle}
            </Link>
          </>
        }
      >
        <RegisterForm cities={cities} defaultRole={params.role === "instructor" ? "instructor" : "parent"} />
      </AuthCard>
    </Container>
  );
}
