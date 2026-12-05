/**
 * Allow-list of icon keys administrators can assign to activity categories.
 * The database stores the key (categories.icon); the UI maps it to an icon.
 * Adding an icon: add the key here and its component in
 * components/category-icon.tsx (TypeScript enforces both stay in sync).
 */
export const CATEGORY_ICON_KEYS = [
  "waves",
  "goal",
  "basketball",
  "volleyball",
  "person-standing",
  "hand-fist",
  "palette",
  "brush",
  "music",
  "piano",
  "guitar",
  "mic",
  "feather",
  "footprints",
  "chess-king",
  "chess-knight",
  "languages",
  "calculator",
  "bot",
  "code-xml",
  "backpack",
  "lightbulb",
  "flask-conical",
  "book-open-text",
  "puzzle",
  "bike",
  "dumbbell",
  "trophy",
  "sparkles",
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const DEFAULT_CATEGORY_ICON: CategoryIconKey = "sparkles";

export function isCategoryIconKey(value: unknown): value is CategoryIconKey {
  return typeof value === "string" && (CATEGORY_ICON_KEYS as readonly string[]).includes(value);
}
