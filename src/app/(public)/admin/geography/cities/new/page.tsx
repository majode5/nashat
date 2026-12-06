import type { Metadata } from "next";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, LocationForm } from "@/features/administration";
import { getAdminGeography } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.newCity };

export default async function NewCityPage() {
  const { regions } = await getAdminGeography();
  const options = regions
    .filter((region) => region.isActive)
    .map((region) => ({ id: region.id, name: localize(region.name) }));
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={getMessages().admin.catalog.newCity}
        subtitle={getMessages().admin.catalog.geographySubtitle}
      />
      <Card>
        <CardBody>
          <LocationForm regions={options} />
        </CardBody>
      </Card>
    </div>
  );
}
