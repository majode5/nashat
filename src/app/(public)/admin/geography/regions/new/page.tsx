import type { Metadata } from "next";
import { Card, CardBody } from "@/components/ui";
import { AdminPageHeader, RegionForm } from "@/features/administration";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.newRegion };

export default async function NewRegionPage() {
  await requireUser({ roles: ["admin"], next: "/admin/geography/regions/new" });
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={getMessages().admin.catalog.newRegion} />
      <Card>
        <CardBody>
          <RegionForm />
        </CardBody>
      </Card>
    </div>
  );
}
