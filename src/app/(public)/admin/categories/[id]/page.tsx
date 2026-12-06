import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, CategoryForm } from "@/features/administration";
import { getAdminCategories } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.editCategory };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = (await getAdminCategories()).find((item) => item.id === id);
  if (!category) notFound();
  const c = getMessages().admin.catalog;
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={`${c.editCategory}: ${localize(category.name)}`}
        subtitle={c.courses(category.usage)}
      />
      <Card>
        <CardBody>
          <CategoryForm category={category} />
        </CardBody>
      </Card>
    </div>
  );
}
