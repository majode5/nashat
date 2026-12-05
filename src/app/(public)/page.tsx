import { ArrowLeft, Info } from "lucide-react";
import { Container } from "@/components/layout";
import { LinkButton } from "@/components/ui";
import { CategoryGrid } from "@/features/categories";
import { getActiveCategories } from "@/features/categories/server";
import { CourseGrid } from "@/features/courses";
import { getActiveLocations } from "@/features/locations/server";
import { SearchBar, parseSearchParams, searchHref } from "@/features/search";
import { searchCourses } from "@/features/search/server";
import { getMessages } from "@/i18n";
import { shouldShowDemoData } from "@/lib/db";
import { todayIsoDate } from "@/utils/format";
import { AudienceSection } from "./_components/audience-section";
import { CitiesSection } from "./_components/cities-section";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";
import { SectionHeading } from "./_components/section-heading";

/** Rendered per request: listings change as courses open, fill up and end. */
export const dynamic = "force-dynamic";

const UPCOMING_COUNT = 6;

export default async function HomePage() {
  const t = getMessages();
  const [categories, locations, upcoming] = await Promise.all([
    getActiveCategories(),
    getActiveLocations(),
    searchCourses({ ...parseSearchParams({}), startFrom: todayIsoDate() }, UPCOMING_COUNT),
  ]);

  return (
    <>
      <Hero
        search={
          <SearchBar
            variant="hero"
            categories={categories.map((category) => ({ value: category.slug, label: category.name }))}
            cities={locations.map((location) => ({ value: location.slug, label: location.name }))}
          />
        }
      />

      {shouldShowDemoData() && (
        <div className="border-b border-amber-200 bg-amber-50">
          <Container className="flex items-center gap-2 py-2.5 text-sm text-amber-900">
            <Info className="size-4 shrink-0" aria-hidden />
            {t.home.demoNotice}
          </Container>
        </div>
      )}

      <section className="py-14 sm:py-20">
        <Container>
          <SectionHeading title={t.home.categoriesTitle} description={t.home.categoriesDescription} />
          <CategoryGrid
            categories={categories}
            hrefFor={(category) => searchHref({ category: category.slug })}
          />
        </Container>
      </section>

      {upcoming.items.length > 0 && (
        <section className="border-y border-line bg-surface py-14 sm:py-20">
          <Container>
            <SectionHeading
              title={t.home.upcomingTitle}
              description={t.home.upcomingDescription}
              action={
                <LinkButton href="/courses" variant="secondary" endIcon={<ArrowLeft aria-hidden />}>
                  {t.home.viewAllCourses}
                </LinkButton>
              }
            />
            <CourseGrid courses={upcoming.items} />
          </Container>
        </section>
      )}

      <CitiesSection locations={locations} />
      <AudienceSection />
      <HowItWorks />
    </>
  );
}
