import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import {
  ADMIN_COURSE_TABS,
  AdminPageHeader,
  AdminPagination,
  AdminSearchForm,
  DemoBadge,
  FilterTabs,
  adminHref,
  isAdminCourseTab,
  type AdminCourseTab,
} from "@/features/administration";
import { getAdminCourses } from "@/features/administration/server";
import { CourseStatusBadge, type CourseStatus } from "@/features/courses";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import { formatDate, formatDateRange, formatPrice } from "@/utils/format";
import { pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.courses.title };

const TABS = Object.keys(ADMIN_COURSE_TABS) as AdminCourseTab[];

export default async function AdminCoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const params = await searchParams;
  const tab: AdminCourseTab = isAdminCourseTab(param(params.tab))
    ? (param(params.tab) as AdminCourseTab)
    : "pending";
  const q = param(params.q);
  const result = await getAdminCourses({ tab, q, page: pageParam(params.page) });

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={t.courses.title} subtitle={t.courses.subtitle} />
      <FilterTabs
        label={t.courses.title}
        current={tab}
        tabs={TABS.map((value) => ({
          value,
          label: t.courses.tabs[value],
          href: adminHref("/admin/courses", { tab: value, q }),
        }))}
      />
      <AdminSearchForm action="/admin/courses" q={q} keep={{ tab }} placeholder={t.courses.columns.course} />

      {result.items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t.common.empty} />
      ) : (
        <ul className="grid gap-3">
          {result.items.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/courses/${row.id}`}
                className="grid gap-2 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-primary-300"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{row.title}</span>
                  <CourseStatusBadge status={row.status as CourseStatus} />
                  <DemoBadge show={row.isDemo} />
                </div>
                <p className="text-sm text-ink-muted">
                  {row.instructorName}
                  {row.categoryName && ` · ${localize(row.categoryName)}`}
                  {row.cityName && ` · ${localize(row.cityName)}`}
                </p>
                <p className="text-xs text-ink-subtle">
                  {row.startDate && row.endDate && formatDateRange(row.startDate, row.endDate)}
                  {row.priceAgorot !== null && ` · ${formatPrice(row.priceAgorot)}`}
                  {row.capacity !== null && ` · ${row.reservedSeats}/${row.capacity}`}
                  {row.submittedAt && ` · ${t.courses.submittedAt} ${formatDate(new Date(row.submittedAt))}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AdminPagination
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        hrefFor={(page) => adminHref("/admin/courses", { tab, q, page })}
      />
    </div>
  );
}
