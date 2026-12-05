import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Alert, Card, CardBody, CardDescription, CardHeader, CardTitle, LinkButton } from "@/components/ui";
import { ProfileForm } from "@/features/authentication";
import { requireUser } from "@/features/authentication/server";
import { getMyInstructorProfile } from "@/features/instructors/server";
import { ParentCityForm } from "@/features/parents";
import { getMyParentSettings } from "@/features/parents/server";
import { getMessages } from "@/i18n";
import { getCityOptions } from "../_components/city-options";

export const metadata: Metadata = { title: getMessages().account.profile.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const statusTone = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
} as const;

export default async function AccountPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages();
  const user = await requireUser({ next: "/account" });
  const params = await searchParams;

  const [parentSettings, instructorProfile, cities] = await Promise.all([
    user.role === "parent" ? getMyParentSettings() : null,
    user.role === "instructor" ? getMyInstructorProfile() : null,
    user.role === "parent" ? getCityOptions() : [],
  ]);

  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-bold sm:text-3xl">
        {t.account.greeting(user.fullName.split(" ")[0] ?? user.fullName)}
      </h1>
      {params.welcome === "1" && <Alert tone="success">{t.account.welcome}</Alert>}
      {params.passwordReset === "1" && <Alert tone="success">{t.auth.resetDone}</Alert>}

      {instructorProfile && (
        <Alert
          tone={statusTone[instructorProfile.status]}
          title={t.account.instructor.status[instructorProfile.status]}
        >
          {instructorProfile.statusReason && (
            <p>{t.account.instructor.reason(instructorProfile.statusReason)}</p>
          )}
          <LinkButton href="/account/instructor" variant="link" endIcon={<ArrowLeft />} className="mt-1">
            {t.account.instructor.manage}
          </LinkButton>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.account.profile.title}</CardTitle>
          <CardDescription>{t.account.profile.subtitle}</CardDescription>
        </CardHeader>
        <CardBody>
          <ProfileForm fullName={user.fullName} email={user.email} phone={user.phone} />
        </CardBody>
      </Card>

      {parentSettings && (
        <Card>
          <CardHeader>
            <CardTitle>{t.account.profile.cityTitle}</CardTitle>
            <CardDescription>{t.account.profile.cityDescription}</CardDescription>
          </CardHeader>
          <CardBody>
            <ParentCityForm cities={cities} citySlug={parentSettings.citySlug} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
