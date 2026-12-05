"use server";

import { z } from "zod";
import { withPublicScope } from "@/lib/db";
import { recordCourseView as recordView } from "../repositories/course-listings.repository";

/**
 * Counts one view of a course page (feeds instructor statistics). Called from
 * the browser after the page renders, so prefetches and bots that don't run
 * JavaScript aren't counted. Invalid ids are ignored silently.
 */
export async function recordCourseView(courseId: string): Promise<void> {
  const parsed = z.uuid().safeParse(courseId);
  if (!parsed.success) return;
  try {
    await withPublicScope((tx) => recordView(tx, parsed.data));
  } catch (error) {
    // Statistics must never break the page.
    console.error("recordCourseView failed", error);
  }
}
