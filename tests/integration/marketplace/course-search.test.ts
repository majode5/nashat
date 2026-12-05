/**
 * Marketplace search against the real schema + demo seed (embedded database).
 * Demo seed facts used here: 28 public courses, 16 categories, course 1005 is
 * full, 1030–1037 are draft / pending / suspended / expired / completed /
 * unapproved-instructor courses that must never be listed.
 */
import { parseSearchParams, type RawSearchParams } from "@/features/search";
import { searchPublicCourses } from "@/features/search/server";
import { asPublic, demoId } from "../support/embedded-db";

const search = (raw: RawSearchParams, options: { includeDemo?: boolean; pageSize?: number } = {}) =>
  asPublic((tx) =>
    searchPublicCourses(tx, parseSearchParams(raw), {
      includeDemo: options.includeDemo ?? true,
      pageSize: options.pageSize ?? 100,
    }),
  );

describe("course search", () => {
  it("lists only publicly visible courses", async () => {
    const result = await search({});
    expect(result.total).toBe(28);
    const ids = new Set(result.items.map((course) => course.id));
    for (const hidden of [1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037]) {
      expect(ids.has(demoId(hidden))).toBe(false);
    }
    expect(ids.has(demoId(1005))).toBe(true);
  });

  it("hides demo data when disabled", async () => {
    expect((await search({}, { includeDemo: false })).total).toBe(0);
  });

  it("filters by category and city", async () => {
    const swimming = await search({ category: "swimming" });
    expect(swimming.total).toBeGreaterThan(0);
    expect(swimming.items.every((course) => course.category.slug === "swimming")).toBe(true);

    const jatt = await search({ city: "jatt" });
    expect(jatt.items.every((course) => course.location.slug === "jatt")).toBe(true);
    expect((await search({ category: "no-such-category" })).total).toBe(0);
  });

  it("filters by child age, price and start date", async () => {
    const age = await search({ age: "4" });
    expect(age.items.every((course) => course.minAge <= 4 && course.maxAge >= 4)).toBe(true);

    const price = await search({ minPrice: "400", maxPrice: "600" });
    expect(price.total).toBeGreaterThan(0);
    expect(price.items.every((course) => course.priceAgorot >= 40_000 && course.priceAgorot <= 60_000)).toBe(
      true,
    );

    const all = await search({});
    const pivot = all.items.map((course) => course.startDate).sort()[10] ?? "";
    const later = await search({ startFrom: pivot });
    expect(later.items.every((course) => course.startDate >= pivot)).toBe(true);
    expect(later.total).toBeLessThan(all.total);
  });

  it("keeps only courses whose meetings all fall on the chosen days", async () => {
    const result = await search({ days: ["0", "2"] });
    expect(result.total).toBeGreaterThan(0);
    for (const course of result.items) {
      expect(course.weeklySchedule.every((slot) => slot.day === 0 || slot.day === 2)).toBe(true);
    }
  });

  it("matches Arabic text regardless of letter forms and diacritics", async () => {
    const exact = await search({ q: "سباحة" });
    expect(exact.total).toBeGreaterThan(0);
    expect((await search({ q: "سباحه" })).total).toBe(exact.total); // ة / ه
    expect((await search({ q: "سِبَاحَة" })).total).toBe(exact.total); // tashkeel
    expect((await search({ q: "سباحة متقدمة" })).total).toBeLessThan(exact.total); // AND of terms
  });

  it("treats LIKE wildcards in the query as literal text", async () => {
    expect((await search({ q: "%" })).total).toBe(0);
    expect((await search({ q: "_" })).total).toBe(0);
  });

  it("filters by instructor rating and availability", async () => {
    const rated = await search({ minRating: "4.5" });
    expect(rated.total).toBeGreaterThan(0);
    expect(rated.items.every((course) => (course.instructor.ratingAverage ?? 0) >= 4.5)).toBe(true);

    const available = await search({ available: "1" });
    expect(available.items.some((course) => course.id === demoId(1005))).toBe(false);
    expect(available.items.every((course) => course.seatsLeft > 0)).toBe(true);
  });

  it("sorts results", async () => {
    const prices = (await search({ sort: "price_asc" })).items.map((course) => course.priceAgorot);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const descending = (await search({ sort: "price_desc" })).items.map((course) => course.priceAgorot);
    expect(descending).toEqual([...prices].reverse().sort((a, b) => b - a));
    const soonest = (await search({})).items;
    expect(soonest.at(-1)?.id).toBe(demoId(1005)); // full courses last
  });

  it("paginates with a stable total", async () => {
    const first = await search({}, { pageSize: 12 });
    const third = await search({ page: "3" }, { pageSize: 12 });
    const beyond = await search({ page: "9" }, { pageSize: 12 });
    expect(first.items).toHaveLength(12);
    expect(third.items).toHaveLength(4);
    expect(beyond.items).toHaveLength(0);
    expect(beyond.total).toBe(28);
    const firstIds = new Set(first.items.map((course) => course.id));
    expect(third.items.some((course) => firstIds.has(course.id))).toBe(false);
  });
});
