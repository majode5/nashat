import { ArrowRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { CourseEditor, CourseStatusBadge, isPubliclyListed } from "@/features/courses";
import { getMyCourse } from "@/features/courses/server";
import { getMyInstructorProfile } from "@/features/instructors/server";
import { getMySubscriptionOverview } from "@/features/subscriptions/server";
import { getMessages } from "@/i18n";
import { getPublicSetting } from "@/lib/settings";
import { todayIsoDate } from "@/utils/format";
import { getCityOptions } from "../../../_components/city-options";
import { getCategoryOptions } from "../../_components/catalog-options";
import { ProfileStatusAlert } from "../../_components/profile-status-alert";

export const metadata: Metadata = { title: getMessages().dashboard.editor.editTitle };

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function EditCoursePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const t = getMessages().dashboard;
  const { id } = await params;
  await requireUser({ roles: ["instructor"], next: `/dashboard/courses/${id}` });
  const [course, categories, cities, requireApproval, profile, overview, query] = await Promise.all([
    getMyCourse(id),
    getCategoryOptions(),
    getCityOptions(),
    getPublicSetting("courses.require_admin_approval"),
    getMyInstructorProfile(),
    getMySubscriptionOverview(),
    searchParams,
  ]);
  if (!course) notFound();

  const saved = typeof query.saved === "string" ? query.saved : null;
  const savedMessage =
    saved === "duplicated"
      ? t.courses.done.duplicated
      : saved === "created"
        ? t.editor.created
        : saved === "submitted"
          ? t.editor.submitted
          : saved === "published"
            ? t.editor.published
            : null;
  const readOnlyNote =
    course.status === "completed" || course.status === "suspended" || course.status === "archived"
      ? t.editor.readOnly[course.status]
      : null;

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <div>
          <LinkButton href="/dashboard/courses" variant="link" size="sm" startIcon={<ArrowRight />}>
            {t.editor.backToList}
          </LinkButton>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h1 className="min-w-0 text-2xl font-bold sm:text-3xl">{course.title ?? t.editor.editTitle}</h1>
            <CourseStatusBadge status={course.status} />
          </div>
          {isPubliclyListed(course.status) && (
            <LinkButton href={`/courses/${course.id}`} variant="outline" size="sm" endIcon={<ExternalLink />}>
              {t.courses.actions.view}
            </LinkButton>
          )}
        </div>
      </header>
      {savedMessage && <Alert tone="success">{savedMessage}</Alert>}
      {readOnlyNote && (
        <Alert tone={course.status === "suspended" ? "danger" : "info"} title={readOnlyNote}>
          {course.status === "suspended" && course.statusReason && (
            <p>{getMessages().account.instructor.reason(course.statusReason)}</p>
          )}
        </Alert>
      )}
      {course.status === "pending_approval" && (
        <Alert tone="warning">{t.courses.statusNotes.pending_approval}</Alert>
      )}
      {course.statusReason === "requirements_missing" && course.status === "draft" && (
        <Alert tone="warning">{t.courses.statusNotes.requirements_missing}</Alert>
      )}
      {profile && <ProfileStatusAlert status={profile.status} />}
      <CourseEditor
        key={course.id}
        course={course}
        categories={categories}
        cities={cities}
        requireApproval={requireApproval}
        today={todayIsoDate()}
        bookingAddonActive={overview.hasListingAccess && Boolean(overview.subscription?.bookingAddonActive)}
      />
    </div>
  );
}
