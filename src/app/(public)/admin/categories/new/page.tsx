import type { Metadata } from "next";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, CategoryForm } from "@/features/administration";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.newCategory };

export default async function NewCategoryPage() {
  await requireUser({ roles: ["admin"], next: "/admin/categories/new" });
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={getMessages().admin.catalog.newCategory} />
      <Card>
        <CardBody>
          <CategoryForm />
        </CardBody>
      </Card>
    </div>
  );
}
