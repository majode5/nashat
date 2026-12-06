import { ScrollText } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui";
import {
  AdminPageHeader,
  AdminPagination,
  AuditList,
  FilterTabs,
  adminHref,
} from "@/features/administration";
import { getAuditLog } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.audit.title };

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const a = t.audit;
  const params = await searchParams;
  const type = param(params.type);
  const entity = param(params.entity);
  const { result, entityTypes } = await getAuditLog({
    entityType: type || undefined,
    entityId: entity || undefined,
    page: pageParam(params.page),
  });

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={a.title} subtitle={a.subtitle} />
      <FilterTabs
        label={a.title}
        current={type || "all"}
        tabs={[
          { value: "all", label: a.allTypes, href: "/admin/audit" },
          ...entityTypes.map((value) => ({
            value,
            label: a.entityTypes[value] ?? value,
            href: adminHref("/admin/audit", { type: value }),
          })),
        ]}
      />
      {result.items.length === 0 ? (
        <EmptyState icon={ScrollText} title={t.common.empty} />
      ) : (
        <AuditList entries={result.items} />
      )}
      <AdminPagination
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        hrefFor={(page) => adminHref("/admin/audit", { type, entity, page })}
      />
    </div>
  );
}
