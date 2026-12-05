import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { CourseEditor } from "@/features/courses";
import { getMyInstructorProfile } from "@/features/instructors/server";
import { getMySubscriptionOverview } from "@/features/subscriptions/server";
import { getMessages } from "@/i18n";
import { getPublicSetting } from "@/lib/settings";
import { todayIsoDate } from "@/utils/format";
import { getCityOptions } from "../../../_components/city-options";
import { getCategoryOptions } from "../../_components/catalog-options";
import { ProfileStatusAlert } from "../../_components/profile-status-alert";

export const metadata: Metadata = { title: getMessages().dashboard.editor.newTitle };

export default async function NewCoursePage() {
  const t = getMessages().dashboard.editor;
  await requireUser({ roles: ["instructor"], next: "/dashboard/courses/new" });
  const [categories, cities, requireApproval, profile, overview] = await Promise.all([
    getCategoryOptions(),
    getCityOptions(),
    getPublicSetting("courses.require_admin_approval"),
    getMyInstructorProfile(),
    getMySubscriptionOverview(),
  ]);

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <div>
          <LinkButton href="/dashboard/courses" variant="link" size="sm" startIcon={<ArrowRight />}>
            {t.backToList}
          </LinkButton>
        </div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t.newTitle}</h1>
      </header>
      {profile && <ProfileStatusAlert status={profile.status} />}
      <CourseEditor
        course={null}
        categories={categories}
        cities={cities}
        requireApproval={requireApproval}
        today={todayIsoDate()}
        bookingAddonActive={overview.hasListingAccess && Boolean(overview.subscription?.bookingAddonActive)}
      />
    </div>
  );
}
