/** Public API of the search feature (client-safe). */
export {
  DEFAULT_SORT,
  RATING_OPTIONS,
  SEARCH_PAGE_SIZE,
  SORT_OPTIONS,
  activeFilterKeys,
  parseSearchParams,
  searchHref,
  toSearchParams,
  withoutFilter,
  type CourseSearchQuery,
  type FilterKey,
  type RawSearchParams,
  type SortOption,
} from "./domain/search-params";
export { ActiveFilters, type ActiveFiltersProps } from "./components/active-filters";
export { FiltersPanel, type FiltersPanelProps } from "./components/filters-panel";
export { Pagination, pageWindow, type PaginationProps } from "./components/pagination";
export { SearchBar, type SearchBarProps } from "./components/search-bar";
export { SortSelect, type SortSelectProps } from "./components/sort-select";
