import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, RegionForm } from "@/features/administration";
import { getAdminGeography } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.editRegion };

export default async function EditRegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const region = (await getAdminGeography()).regions.find((item) => item.id === id);
  if (!region) notFound();
  const c = getMessages().admin.catalog;
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={`${c.editRegion}: ${localize(region.name)}`}
        subtitle={c.citiesCount(region.activeCities)}
      />
      <Card>
        <CardBody>
          <RegionForm region={region} />
        </CardBody>
      </Card>
    </div>
  );
}
