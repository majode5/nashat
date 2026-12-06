import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, LinkButton } from "@/components/ui";
import { ActiveBadge, AdminPageHeader, DoneAlert } from "@/features/administration";
import { getAdminGeography } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import type { SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.catalog.geographyTitle };

const rowClasses =
  "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 transition-colors hover:border-primary-300";

export default async function AdminGeographyPage({ searchParams }: { searchParams: SearchParams }) {
  const c = getMessages().admin.catalog;
  const params = await searchParams;
  const { regions, locations } = await getAdminGeography();

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader
        title={c.geographyTitle}
        subtitle={c.geographySubtitle}
        actions={
          <>
            <LinkButton
              href="/admin/geography/cities/new"
              size="sm"
              startIcon={<Plus className="size-4" aria-hidden />}
            >
              {c.newCity}
            </LinkButton>
            <LinkButton href="/admin/geography/regions/new" size="sm" variant="outline">
              {c.newRegion}
            </LinkButton>
          </>
        }
      />
      <DoneAlert done={params.done} messages={c.done} />

      {regions.map((region) => {
        const cities = locations.filter((location) => location.regionId === region.id);
        return (
          <Card key={region.id}>
            <CardBody className="grid gap-3">
              <Link href={`/admin/geography/regions/${region.id}`} className={rowClasses}>
                <span className="grid">
                  <span className="text-xs text-ink-muted">{c.region}</span>
                  <span className="text-lg font-semibold">{localize(region.name)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-sm text-ink-muted">{c.citiesCount(region.activeCities)}</span>
                  <ActiveBadge active={region.isActive} />
                </span>
              </Link>
              <ul className="grid gap-2 sm:grid-cols-2">
                {cities.map((city) => (
                  <li key={city.id}>
                    <Link href={`/admin/geography/cities/${city.id}`} className={rowClasses}>
                      <span className="grid min-w-0">
                        <span className="truncate font-medium">{localize(city.name)}</span>
                        <span className="text-xs text-ink-muted">{c.courses(city.usage)}</span>
                      </span>
                      <ActiveBadge active={city.isActive} />
                    </Link>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
