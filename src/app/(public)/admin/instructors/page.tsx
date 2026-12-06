import { UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import {
  AdminPageHeader,
  AdminPagination,
  AdminSearchForm,
  DemoBadge,
  FilterTabs,
  INSTRUCTOR_STATUSES,
  InstructorStatusBadge,
  adminHref,
  type InstructorStatus,
} from "@/features/administration";
import { getAdminInstructors } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import { formatDate } from "@/utils/format";
import { pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.instructors.title };

const TABS = ["pending", "approved", "rejected", "suspended", "all"] as const;
type Tab = (typeof TABS)[number];

export default async function AdminInstructorsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const params = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(param(params.tab))
    ? (param(params.tab) as Tab)
    : "pending";
  const q = param(params.q);
  const status: InstructorStatus | null = (INSTRUCTOR_STATUSES as readonly string[]).includes(tab)
    ? (tab as InstructorStatus)
    : null;
  const result = await getAdminInstructors({ status, q, page: pageParam(params.page) });
  const href = (next: { tab?: Tab; page?: number }) =>
    adminHref("/admin/instructors", { tab: next.tab ?? tab, q, page: next.page });

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={t.instructors.title} subtitle={t.instructors.subtitle} />
      <FilterTabs
        label={t.instructors.title}
        current={tab}
        tabs={TABS.map((value) => ({
          value,
          label: t.instructors.tabs[value],
          href: adminHref("/admin/instructors", { tab: value, q }),
        }))}
      />
      <AdminSearchForm action="/admin/instructors" q={q} keep={{ tab }} />

      {result.items.length === 0 ? (
        <EmptyState icon={UsersRound} title={t.common.empty} />
      ) : (
        <ul className="grid gap-3">
          {result.items.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/instructors/${row.id}`}
                className="grid gap-2 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-primary-300"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{row.displayName}</span>
                  <InstructorStatusBadge status={row.status} />
                  {row.accountStatus === "suspended" && (
                    <span className="text-sm text-danger">{t.users.statuses.suspended}</span>
                  )}
                  <DemoBadge show={row.isDemo} />
                </div>
                <p className="text-sm text-ink-muted">
                  {t.instructors.kinds[row.kind]}
                  {row.cityName && ` · ${localize(row.cityName)}`}
                  {" · "}
                  {t.instructors.coursesCount(row.listedCourses, row.totalCourses)}
                  {" · "}
                  {row.planName ? localize(row.planName) : t.instructors.noSubscription}
                </p>
                <p className="text-xs text-ink-subtle">
                  {row.email && <span dir="ltr">{row.email}</span>}
                  {row.email && " · "}
                  {t.instructors.columns.joined} {formatDate(new Date(row.createdAt))}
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
        hrefFor={(page) => href({ page })}
      />
    </div>
  );
}
