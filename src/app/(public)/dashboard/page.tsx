import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert, Card, CardBody, LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { getInstructorBookingCounts } from "@/features/bookings/server";
import { OwnCourseList } from "@/features/courses";
import { getMyCourses, getMyRecentViews } from "@/features/courses/server";
import { getMyInstructorProfile } from "@/features/instructors/server";
import { getMySubscriptionOverview } from "@/features/subscriptions/server";
import { getMessages } from "@/i18n";
import { intlLocale } from "@/utils/format";
import { CommandDoneAlert } from "./_components/command-done-alert";
import { ProfileStatusAlert } from "./_components/profile-status-alert";
import { SubscriptionSummary } from "./_components/subscription-summary";

export const metadata: Metadata = { title: getMessages().dashboard.overview.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DashboardOverviewPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().dashboard;
  await requireUser({ roles: ["instructor"], next: "/dashboard" });
  const [profile, courses, overview, views30, bookingCounts, params] = await Promise.all([
    getMyInstructorProfile(),
    getMyCourses(),
    getMySubscriptionOverview(),
    getMyRecentViews(30),
    getInstructorBookingCounts(),
    searchParams,
  ]);
  if (!profile) notFound();

  const count = (...statuses: string[]) =>
    courses.filter((course) => statuses.includes(course.status)).length;
  const stats = [
    { label: t.overview.stats.listed, value: count("published", "full") },
    { label: t.overview.stats.pending, value: count("pending_approval") },
    { label: t.overview.stats.drafts, value: count("draft") },
    { label: t.overview.stats.activeBookings, value: bookingCounts.confirmed },
    { label: t.overview.stats.views, value: courses.reduce((sum, course) => sum + course.viewCount, 0) },
    { label: t.overview.stats.views30, value: views30 },
  ];

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.overview.title}</h1>
          <p className="text-ink-muted">{t.overview.subtitle}</p>
        </div>
        <LinkButton href="/dashboard/courses/new" startIcon={<Plus />}>
          {t.overview.addCourse}
        </LinkButton>
      </header>

      <CommandDoneAlert done={params.done} />
      <ProfileStatusAlert status={profile.status} reason={profile.statusReason} />
      <SubscriptionSummary overview={overview} />
      {bookingCounts.pending > 0 && (
        <Alert tone="info">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {t.overview.pendingBookings(bookingCounts.pending)}
            <LinkButton href="/dashboard/bookings" variant="secondary" size="sm">
              {t.overview.reviewBookings}
            </LinkButton>
          </span>
        </Alert>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Card className="h-full">
              <CardBody className="grid gap-1">
                <span className="text-2xl font-bold tabular-nums">
                  {stat.value.toLocaleString(intlLocale())}
                </span>
                <span className="text-sm text-ink-muted">{stat.label}</span>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>

      {courses.length > 0 && (
        <section className="grid gap-3" aria-labelledby="recent-courses">
          <div className="flex items-center justify-between gap-2">
            <h2 id="recent-courses" className="text-lg font-semibold">
              {t.overview.recentCourses}
            </h2>
            <LinkButton href="/dashboard/courses" variant="link" size="sm">
              {t.overview.allCourses}
            </LinkButton>
          </div>
          <OwnCourseList courses={courses.slice(0, 3)} returnTo="/dashboard" />
        </section>
      )}
    </div>
  );
}
