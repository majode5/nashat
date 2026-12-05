import "server-only";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import { listActiveLocations } from "../repositories/locations.repository";
import type { LocationSummary } from "../types";

export function getActiveLocations(): Promise<LocationSummary[]> {
  return withPublicScope((tx) => listActiveLocations(tx, { includeDemo: shouldShowDemoData() }));
}
