import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/ui";
import { ActiveBadge, AdminPageHeader, DoneAlert } from "@/features/administration";
import { getAdminCategories } from "@/features/administration/server";
import { CategoryIcon } from "@/features/categories";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import type { SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.categoriesTitle };

export default async function AdminCategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const c = t.catalog;
  const params = await searchParams;
  const categories = await getAdminCategories();

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={c.categoriesTitle}
        subtitle={c.categoriesSubtitle}
        actions={
          <LinkButton
            href="/admin/categories/new"
            size="sm"
            startIcon={<Plus className="size-4" aria-hidden />}
          >
            {c.newCategory}
          </LinkButton>
        }
      />
      <DoneAlert done={params.done} messages={c.done} />
      <ul className="grid gap-2 sm:grid-cols-2">
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={`/admin/categories/${category.id}`}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-primary-300"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700">
                <CategoryIcon icon={category.icon} />
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate font-semibold">{localize(category.name)}</span>
                <span className="text-xs text-ink-muted">{c.courses(category.usage)}</span>
              </span>
              <ActiveBadge active={category.isActive} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
