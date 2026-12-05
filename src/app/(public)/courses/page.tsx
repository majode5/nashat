import { SearchX, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { Container } from "@/components/layout";
import { EmptyState, LinkButton } from "@/components/ui";
import { getActiveCategories } from "@/features/categories/server";
import { CourseGrid } from "@/features/courses";
import { getActiveLocations } from "@/features/locations/server";
import {
  ActiveFilters,
  FiltersPanel,
  Pagination,
  SORT_OPTIONS,
  SearchBar,
  SortSelect,
  activeFilterKeys,
  parseSearchParams,
  searchHref,
  type RawSearchParams,
} from "@/features/search";
import { searchCourses } from "@/features/search/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

const t = getMessages();

export const metadata: Metadata = {
  title: t.search.pageTitle,
  description: t.search.pageDescription,
};

export default async function CoursesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = parseSearchParams(await searchParams);
  const [categories, locations, results] = await Promise.all([
    getActiveCategories(),
    getActiveLocations(),
    searchCourses(query),
  ]);

  const categoryNames = Object.fromEntries(categories.map((category) => [category.slug, category.name]));
  const cityNames = Object.fromEntries(locations.map((location) => [location.slug, location.name]));
  const filterCount = activeFilterKeys(query).filter(
    (key) => !["q", "category", "city", "age"].includes(key),
  ).length;
  const sortOptions = SORT_OPTIONS.map((sort) => ({
    value: sort,
    label: t.search.sort[sort],
    href: searchHref({ ...query, sort, page: 1 }),
  }));

  return (
    <>
      <section className="border-b border-line bg-gradient-to-b from-primary-50/70 to-background">
        <Container className="grid gap-5 py-8 sm:py-10">
          <div className="grid gap-1.5">
            <h1 className="text-3xl font-bold sm:text-4xl">{t.search.pageTitle}</h1>
            <p className="text-ink-muted">{t.search.pageDescription}</p>
          </div>
          <SearchBar
            query={query}
            categories={categories.map((category) => ({ value: category.slug, label: category.name }))}
            cities={locations.map((location) => ({ value: location.slug, label: location.name }))}
          />
        </Container>
      </section>

      <Container className="grid gap-8 py-8 lg:grid-cols-[17rem_1fr] lg:py-10">
        <aside className="hidden lg:block" aria-label={t.search.filtersTitle}>
          <div className="sticky top-24 rounded-xl border border-line bg-surface p-5 shadow-card">
            <h2 className="mb-4 text-lg font-bold">{t.search.filtersTitle}</h2>
            <FiltersPanel query={query} idPrefix="desktop" />
          </div>
        </aside>

        <div className="grid min-w-0 content-start gap-5">
          <details className="group rounded-xl border border-line bg-surface shadow-card lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="size-5 text-primary-700" aria-hidden />
                {t.search.showFilters}
                {filterCount > 0 && (
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary-700 text-xs text-white">
                    {filterCount}
                  </span>
                )}
              </span>
              <span className="text-sm font-normal text-ink-muted group-open:hidden">+</span>
              <span className="hidden text-sm font-normal text-ink-muted group-open:inline">−</span>
            </summary>
            <div className="border-t border-line p-4">
              <FiltersPanel query={query} idPrefix="mobile" />
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold" aria-live="polite">
              {t.search.resultsCount(results.total)}
            </p>
            <SortSelect label={t.search.sortLabel} value={query.sort} options={sortOptions} />
          </div>

          <ActiveFilters query={query} categoryNames={categoryNames} cityNames={cityNames} />

          {results.items.length > 0 ? (
            <CourseGrid courses={results.items} priorityCount={3} />
          ) : (
            <div className="rounded-xl border border-dashed border-line-strong bg-surface">
              <EmptyState
                icon={SearchX}
                title={t.search.noResultsTitle}
                description={t.search.noResultsDescription}
                action={
                  results.total > 0 ? (
                    <LinkButton href={searchHref({ ...query, page: 1 })} variant="secondary">
                      {t.search.firstPage}
                    </LinkButton>
                  ) : activeFilterKeys(query).length > 0 ? (
                    <LinkButton href="/courses" variant="secondary">
                      {t.search.clearFilters}
                    </LinkButton>
                  ) : undefined
                }
              />
            </div>
          )}

          <Pagination query={query} total={results.total} pageSize={results.pageSize} />
        </div>
      </Container>
    </>
  );
}
