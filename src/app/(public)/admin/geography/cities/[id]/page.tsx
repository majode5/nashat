import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, LocationForm } from "@/features/administration";
import { getAdminGeography } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.editCity };

export default async function EditCityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { regions, locations } = await getAdminGeography();
  const location = locations.find((item) => item.id === id);
  if (!location) notFound();
  const c = getMessages().admin.catalog;
  const options = regions
    .filter((region) => region.isActive || region.id === location.regionId)
    .map((region) => ({ id: region.id, name: localize(region.name) }));
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={`${c.editCity}: ${localize(location.name)}`}
        subtitle={c.courses(location.usage)}
      />
      <Card>
        <CardBody>
          <LocationForm location={location} regions={options} />
        </CardBody>
      </Card>
    </div>
  );
}
