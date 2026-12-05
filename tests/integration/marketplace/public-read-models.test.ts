/**
 * Categories, locations, course details, instructor profiles and reviews as
 * anonymous visitors see them (embedded database with demo data).
 */
import { listActiveCategories } from "@/features/categories/server";
import { findPublicCourseById } from "@/features/courses/server";
import { findPublicInstructorBySlug } from "@/features/instructors/server";
import { listActiveLocations } from "@/features/locations/server";
import { getRatingSummary, listPublicReviews } from "@/features/reviews/server";
import { asPublic, asScope, demoId } from "../support/embedded-db";

const visible = { includeDemo: true };

describe("public read models", () => {
  it("counts open courses per category and city", async () => {
    const [categories, locations] = await asPublic(
      async (tx) =>
        [await listActiveCategories(tx, visible), await listActiveLocations(tx, visible)] as const,
    );
    expect(categories).toHaveLength(16);
    expect(categories.reduce((sum, category) => sum + category.courseCount, 0)).toBe(28);
    expect(categories[0]?.name).toBeTruthy();
    expect(locations.map((location) => location.slug).sort()).toEqual(["baqa-al-gharbiyye", "jatt", "zemer"]);
    expect(locations.reduce((sum, location) => sum + location.courseCount, 0)).toBe(28);
  });

  it("returns course details only for listed courses", async () => {
    const course = await asPublic((tx) => findPublicCourseById(tx, demoId(1001), visible));
    expect(course?.title).toBeTruthy();
    expect(course?.description.length).toBeGreaterThan(20);
    expect(course?.coverUrl).toMatch(/^\/demo\/covers\/.+\.svg$/);
    expect(course?.weeklySchedule.length).toBeGreaterThan(0);
    for (const hidden of [1030, 1031, 1032, 1033, 1034, 1037]) {
      expect(await asPublic((tx) => findPublicCourseById(tx, demoId(hidden), visible))).toBeNull();
    }
  });

  it("exposes instructor contact details only with consent", async () => {
    const yousef = await asPublic((tx) => findPublicInstructorBySlug(tx, "yousef-omar", visible));
    expect(yousef?.contactOptions.map((option) => option.kind)).toEqual(["whatsapp", "phone", "email"]);

    const eqaa = await asPublic((tx) => findPublicInstructorBySlug(tx, "eqaa-music", visible));
    expect(eqaa).not.toBeNull();
    expect(eqaa?.contactOptions).toEqual([]);

    // Pending instructors have no public profile.
    expect(await asPublic((tx) => findPublicInstructorBySlug(tx, "anas-jaber", visible))).toBeNull();
  });

  it("shows reviews with privacy-preserving reviewer names", async () => {
    const instructor = await asPublic((tx) => findPublicInstructorBySlug(tx, "yousef-omar", visible));
    const target = { instructorId: instructor?.id ?? "" };
    const [reviews, summary] = await asPublic(
      async (tx) =>
        [
          await listPublicReviews(tx, target, { ...visible, limit: 10 }),
          await getRatingSummary(tx, target, visible),
        ] as const,
    );
    expect(reviews.length).toBe(summary.count);
    expect(summary.average).toBe(instructor?.ratingAverage);
    for (const review of reviews) expect(review.reviewerName).toMatch(/^\S+( \S\.)?$/);
  });

  it("counts course views without granting table access", async () => {
    const id = demoId(1002);
    const before = await asScope({ kind: "system" }, (tx) =>
      tx.query<{ view_count: number }>("select view_count from public.courses where id = $1", [id]),
    );
    await asPublic((tx) => tx.query("select public.record_course_view($1)", [id]));
    await asPublic((tx) => tx.query("select public.record_course_view($1)", [demoId(1030)])); // draft: ignored
    const after = await asScope({ kind: "system" }, (tx) =>
      tx.query<{ id: string; view_count: number }>(
        "select id, view_count from public.courses where id = any($1)",
        [[id, demoId(1030)]],
      ),
    );
    expect(after.find((row) => row.id === id)?.view_count).toBe((before[0]?.view_count ?? 0) + 1);
    expect(after.find((row) => row.id === demoId(1030))?.view_count).toBe(0);
  });
});
