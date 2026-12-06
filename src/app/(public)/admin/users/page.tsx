import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui";
import {
  AccountStatusBadge,
  AdminCommandForm,
  AdminPageHeader,
  AdminPagination,
  AdminSearchForm,
  DemoBadge,
  DoneAlert,
  FilterTabs,
  RoleBadge,
  USER_ROLES,
  accountActions,
  accountCommandAction,
  adminHref,
  isUserRole,
} from "@/features/administration";
import { getAdminUsers } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { formatDate } from "@/utils/format";
import { currentHref, pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.users.title };

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const u = t.users;
  const params = await searchParams;
  const role = isUserRole(param(params.role)) ? param(params.role) : "";
  const q = param(params.q);
  const { result, adminId } = await getAdminUsers({
    role: isUserRole(role) ? role : null,
    q,
    page: pageParam(params.page),
  });
  const returnTo = currentHref("/admin/users", params);

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={u.title} subtitle={u.subtitle} />
      <DoneAlert done={params.done} messages={u.done} />
      <FilterTabs
        label={u.title}
        current={role || "all"}
        tabs={[
          { value: "all", label: u.allRoles, href: adminHref("/admin/users", { q }) },
          ...USER_ROLES.map((value) => ({
            value,
            label: u.roles[value],
            href: adminHref("/admin/users", { role: value, q }),
          })),
        ]}
      />
      <AdminSearchForm action="/admin/users" q={q} keep={{ role }} />

      {result.items.length === 0 ? (
        <EmptyState icon={UserRound} title={t.common.empty} />
      ) : (
        <ul className="grid gap-3">
          {result.items.map((user) => (
            <li key={user.id} className="grid gap-2 rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{user.fullName}</span>
                <RoleBadge role={user.role} />
                <AccountStatusBadge status={user.status} />
                <DemoBadge show={user.isDemo} />
                {user.id === adminId && <span className="text-sm text-ink-muted">({u.you})</span>}
              </div>
              <p className="text-sm break-words text-ink-muted">
                {user.email && <span dir="ltr">{user.email}</span>}
                {user.phone && (
                  <>
                    {" · "}
                    <span dir="ltr">{user.phone}</span>
                  </>
                )}
                {" · "}
                {u.columns.joined} {formatDate(new Date(user.createdAt))}
              </p>
              <div className="flex flex-wrap gap-2">
                {accountActions(user, adminId).map((action) => (
                  <AdminCommandForm
                    key={action}
                    action={accountCommandAction}
                    hidden={{ userId: user.id, action, returnTo }}
                    label={u.actions[action]}
                    question={u.questions[action]}
                    variant={action === "suspend" ? "danger" : "outline"}
                    fields={action === "suspend" ? ["reason"] : []}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <AdminPagination
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        hrefFor={(page) => adminHref("/admin/users", { role, q, page })}
      />
    </div>
  );
}
