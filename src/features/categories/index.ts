/** Public API of the categories feature (client-safe). */
export {
  CATEGORY_ICON_KEYS,
  DEFAULT_CATEGORY_ICON,
  isCategoryIconKey,
  type CategoryIconKey,
} from "./domain/category-icon-keys";
export type { CategorySummary } from "./types";
export { CategoryIcon } from "./components/category-icon";
export { CategoryGrid, type CategoryGridProps } from "./components/category-grid";
