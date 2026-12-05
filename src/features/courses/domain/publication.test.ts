import {
  PUBLICATION_ISSUES,
  countSessions,
  courseCapabilities,
  parseIncompleteError,
  publicationIssues,
  type PublicationCandidate,
} from "./publication";

const complete: PublicationCandidate = {
  title: "سباحة",
  description: "وصف كامل للدورة يتجاوز عشرين حرفًا",
  categorySlug: "swimming",
  citySlug: "jatt",
  minAge: 6,
  maxAge: 10,
  priceAgorot: 50000,
  startDate: "2027-01-03",
  endDate: "2027-03-28",
  sessionsCount: 12,
  capacity: 12,
  hasCover: true,
  slotCount: 1,
};

describe("publicationIssues", () => {
  it("accepts a complete course", () => {
    expect(publicationIssues(complete, "2026-12-05")).toEqual([]);
  });

  it("lists every missing requirement in the database's order", () => {
    const empty: PublicationCandidate = {
      title: null,
      description: null,
      categorySlug: null,
      citySlug: null,
      minAge: null,
      maxAge: 8,
      priceAgorot: null,
      startDate: "2027-01-01",
      endDate: null,
      sessionsCount: null,
      capacity: null,
      hasCover: false,
      slotCount: 0,
    };
    expect(publicationIssues(empty, "2026-12-05")).toEqual(
      PUBLICATION_ISSUES.filter((code) => code !== "ended"),
    );
  });

  it("flags a course whose end date has passed (Israel date)", () => {
    expect(publicationIssues({ ...complete, endDate: "2026-12-04" }, "2026-12-05")).toEqual(["ended"]);
    expect(publicationIssues({ ...complete, endDate: "2026-12-05" }, "2026-12-05")).toEqual([]);
  });
});

describe("parseIncompleteError", () => {
  it("reads the database error code", () => {
    expect(parseIncompleteError("course_incomplete:price,schedule")).toEqual(["price", "schedule"]);
    expect(parseIncompleteError("course_incomplete:bogus,cover")).toEqual(["cover"]);
    expect(parseIncompleteError("plan_limit_reached:1")).toBeNull();
  });
});

describe("countSessions", () => {
  it("counts weekly meetings between two dates, inclusive", () => {
    // 2027-01-03 is a Sunday; four weeks → 4 Sundays + 4 Tuesdays.
    expect(countSessions("2027-01-03", "2027-01-30", [0, 2])).toBe(8);
    expect(countSessions("2027-01-03", "2027-01-03", [0])).toBe(1);
    expect(countSessions("2027-01-04", "2027-01-09", [0])).toBe(0);
    expect(countSessions("2027-01-10", "2027-01-03", [0])).toBe(0);
    expect(countSessions("2027-01-03", "2027-01-30", [])).toBe(0);
  });
});

describe("courseCapabilities", () => {
  it("mirrors the transitions the database allows instructors", () => {
    expect(courseCapabilities("draft")).toEqual({
      edit: true,
      submit: true,
      unpublish: false,
      archive: true,
      delete: true,
    });
    expect(courseCapabilities("published")).toMatchObject({
      edit: true,
      submit: false,
      unpublish: true,
      delete: false,
    });
    expect(courseCapabilities("expired")).toMatchObject({ submit: true, archive: true });
    for (const status of ["completed", "suspended", "archived"] as const) {
      expect(courseCapabilities(status).edit).toBe(false);
      expect(courseCapabilities(status).submit).toBe(false);
    }
  });
});
