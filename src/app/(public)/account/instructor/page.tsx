import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { InstructorProfileForm } from "@/features/instructors";
import { getMyInstructorProfile } from "@/features/instructors/server";
import { getMessages } from "@/i18n";
import { getCityOptions } from "../../_components/city-options";

export const metadata: Metadata = { title: getMessages().account.instructor.title };

const statusTone = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
} as const;

export default async function InstructorProfilePage() {
  const t = getMessages().account.instructor;
  await requireUser({ roles: ["instructor"], next: "/account/instructor" });
  const [profile, cities] = await Promise.all([getMyInstructorProfile(), getCityOptions()]);
  if (!profile) notFound();

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <p className="text-ink-muted">{t.subtitle}</p>
        </div>
        {profile.status === "approved" && (
          <LinkButton
            href={`/instructors/${profile.slug}`}
            variant="outline"
            size="sm"
            endIcon={<ExternalLink />}
          >
            {t.viewPublicPage}
          </LinkButton>
        )}
      </header>
      <Alert tone={statusTone[profile.status]} title={t.status[profile.status]}>
        {profile.statusReason && <p>{t.reason(profile.statusReason)}</p>}
      </Alert>
      <InstructorProfileForm profile={profile} cities={cities} />
    </div>
  );
}
