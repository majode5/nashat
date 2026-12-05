import "server-only";
import { cache } from "react";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import type { ContactOption } from "../domain/contact-options";
import {
  findInstructorContactOptions,
  findPublicInstructorBySlug,
} from "../repositories/instructor-profiles.repository";
import type { InstructorProfile } from "../types";

/** Memoized per request (shared by generateMetadata and the page). */
export const getPublicInstructor = cache((slug: string): Promise<InstructorProfile | null> =>
  withPublicScope((tx) => findPublicInstructorBySlug(tx, slug, { includeDemo: shouldShowDemoData() })),
);

export function getInstructorContactOptions(instructorId: string): Promise<ContactOption[]> {
  return withPublicScope((tx) => findInstructorContactOptions(tx, instructorId));
}
