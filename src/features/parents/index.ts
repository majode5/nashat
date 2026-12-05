/** Client-safe public API of the parents feature. */
export type { Child, ParentSettings } from "./types";
export { MAX_CHILDREN_PER_PARENT, ageInYears } from "./domain/children";
export { ChildrenManager, type ChildrenManagerProps } from "./components/children-manager";
export { ParentCityForm } from "./components/parent-city-form";
