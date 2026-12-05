import { BookOpen, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert, EmptyState, LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { OwnCourseList, type CourseStatus, type OwnCourseSummary } from "@/features/courses";
import { getMyCourses } from "@/features/courses/server";
import { getMySubscriptionOverview } from "@/features/subscriptions/server";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { CommandDoneAlert } from "../_components/command-done-alert";

export const metadata: Metadata = { title: getMessages().dashboard.courses.title };

const TABS = {
  all: null,
  active: ["published", "full"],
  pending: ["pending_approval"],
  drafts: ["draft"],
  ended: ["completed", "expired", "suspended"],
  archived: ["archived"],
} as const satisfies Record<string, readonly CourseStatus[] | null>;
type Tab = keyof typeof TABS;

const inTab = (tab: Tab, course: OwnCourseSummary) =>
  TABS[tab] === null || (TABS[tab] as readonly CourseStatus[]).includes(course.status);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DashboardCoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().dashboard.courses;
  await requireUser({ roles: ["instructor"], next: "/dashboard/courses" });
  const params = await searchParams;
  const tab: Tab = typeof params.tab === "string" && params.tab in TABS ? (params.tab as Tab) : "all";
  const [courses, overview] = await Promise.all([getMyCourses(), getMySubscriptionOverview()]);
  const visible = courses.filter((course) => inTab(tab, course));

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
          <p className="text-ink-muted">{t.subtitle}</p>
        </div>
        <LinkButton href="/dashboard/courses/new" startIcon={<Plus />}>
          {t.add}
        </LinkButton>
      </header>

      <CommandDoneAlert done={params.done} />

      {!overview.hasListingAccess && overview.listedCount > 0 && (
        <Alert tone="warning">
          {t.hiddenNoSubscription}{" "}
          <Link href="/dashboard/subscription" className="font-semibold underline">
            {getMessages().dashboard.nav.subscription}
          </Link>
        </Alert>
      )}

      <nav aria-label={t.title}>
        <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {(Object.keys(TABS) as Tab[]).map((key) => {
            const count = courses.filter((course) => inTab(key, course)).length;
            return (
              <li key={key} className="shrink-0">
                <Link
                  href={key === "all" ? "/dashboard/courses" : `/dashboard/courses?tab=${key}`}
                  aria-current={key === tab ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap",
                    key === tab
                      ? "border-primary-600 bg-primary-50 text-primary-800"
                      : "border-line text-ink-muted hover:bg-neutral-50",
                  )}
                >
                  {t.tabs[key]}
                  <span className="text-xs tabular-nums opacity-75">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {visible.length > 0 ? (
        <OwnCourseList
          courses={visible}
          returnTo={tab === "all" ? "/dashboard/courses" : `/dashboard/courses?tab=${tab}`}
        />
      ) : (
        <EmptyState
          icon={BookOpen}
          title={courses.length === 0 ? t.emptyAll : t.empty}
          action={
            courses.length === 0 ? (
              <LinkButton href="/dashboard/courses/new" startIcon={<Plus />}>
                {t.add}
              </LinkButton>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
