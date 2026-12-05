import "server-only";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import { listActiveCategories } from "../repositories/categories.repository";
import type { CategorySummary } from "../types";

export function getActiveCategories(): Promise<CategorySummary[]> {
  return withPublicScope((tx) => listActiveCategories(tx, { includeDemo: shouldShowDemoData() }));
}
