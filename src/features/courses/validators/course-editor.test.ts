import { courseEditorSchema, courseIntentSchema } from "./course-editor";

const base = { title: "سباحة للمبتدئين", schedule: "" };

describe("courseEditorSchema", () => {
  it("accepts a minimal draft", () => {
    const result = courseEditorSchema.parse(base);
    expect(result).toMatchObject({ title: "سباحة للمبتدئين", schedule: [] });
    expect(result.price).toBeUndefined();
  });

  it("converts the shekel price to agorot and rejects 'no price' tricks", () => {
    expect(courseEditorSchema.parse({ ...base, price: "₪ 1,250.50" }).price).toBe(125050);
    for (const price of ["0", "-5", "abc", "12.345", "100001"]) {
      expect(courseEditorSchema.safeParse({ ...base, price }).success).toBe(false);
    }
  });

  it("checks age and date ranges", () => {
    const ages = courseEditorSchema.safeParse({ ...base, minAge: "10", maxAge: "6" });
    expect(ages.success).toBe(false);
    expect(ages.error?.issues[0]?.path).toEqual(["maxAge"]);
    const dates = courseEditorSchema.safeParse({ ...base, startDate: "2027-02-01", endDate: "2027-01-01" });
    expect(dates.error?.issues[0]?.path).toEqual(["endDate"]);
    expect(courseEditorSchema.safeParse({ ...base, minAge: "19" }).success).toBe(false);
  });

  it("validates the weekly schedule JSON", () => {
    const ok = courseEditorSchema.parse({
      ...base,
      schedule: JSON.stringify([{ day: 0, start: "16:00", end: "17:30" }]),
    });
    expect(ok.schedule).toEqual([{ day: 0, start: "16:00", end: "17:30" }]);
    for (const schedule of [
      "not json",
      JSON.stringify([{ day: 7, start: "16:00", end: "17:00" }]),
      JSON.stringify([{ day: 1, start: "17:00", end: "16:00" }]),
      JSON.stringify([
        { day: 1, start: "16:00", end: "17:00" },
        { day: 1, start: "16:00", end: "18:00" },
      ]),
      JSON.stringify(
        Array.from({ length: 15 }, (_, i) => ({
          day: i % 7,
          start: `${String(8 + i).padStart(2, "0")}:00`,
          end: `${String(8 + i).padStart(2, "0")}:30`,
        })),
      ),
    ]) {
      expect(courseEditorSchema.safeParse({ ...base, schedule }).success).toBe(false);
    }
  });

  it("requires a title and a meaningful description", () => {
    expect(courseEditorSchema.safeParse({ ...base, title: "ab" }).success).toBe(false);
    expect(courseEditorSchema.safeParse({ ...base, description: "قصير" }).success).toBe(false);
  });

  it("treats unknown intents as a plain save", () => {
    expect(courseIntentSchema.parse("submit")).toBe("submit");
    expect(courseIntentSchema.parse("publish-now")).toBe("save");
  });
});
