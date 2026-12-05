import { MapPin } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/layout";
import type { LocationSummary } from "@/features/locations";
import { searchHref } from "@/features/search";
import { getMessages } from "@/i18n";
import { SectionHeading } from "./section-heading";

/** Links to the search page filtered by each active city (from the database). */
export function CitiesSection({ locations }: { locations: readonly LocationSummary[] }) {
  const t = getMessages();
  if (locations.length === 0) return null;

  return (
    <section className="py-14 sm:py-20">
      <Container>
        <SectionHeading title={t.home.citiesTitle} description={t.home.citiesDescription} />
        <ul className="grid gap-4 sm:grid-cols-3">
          {locations.map((location) => (
            <li key={location.id}>
              <Link
                href={searchHref({ city: location.slug })}
                className="group flex items-center gap-4 rounded-xl border border-line bg-surface p-5 shadow-card transition hover:border-primary-300 hover:shadow-raised"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-50 text-accent-700 transition-colors group-hover:bg-accent-700 group-hover:text-white">
                  <MapPin className="size-6" aria-hidden />
                </span>
                <span className="grid gap-0.5">
                  <span className="text-lg font-semibold">{location.name}</span>
                  <span className="text-sm text-ink-muted">
                    {location.regionName} · {t.common.coursesCount(location.courseCount)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
