import { ageInYears } from "./domain/children";
import { childInputSchema } from "./validators/child";

describe("ageInYears", () => {
  it("counts whole years and respects birthdays", () => {
    expect(ageInYears("2018-03-14", "2026-03-13")).toBe(7);
    expect(ageInYears("2018-03-14", "2026-03-14")).toBe(8);
    expect(ageInYears("2026-01-01", "2026-06-01")).toBe(0);
  });
});

describe("childInputSchema", () => {
  it("accepts a first name and a past birth date", () => {
    expect(childInputSchema.parse({ firstName: " ليان ", birthDate: "2018-03-14" })).toEqual({
      firstName: "ليان",
      birthDate: "2018-03-14",
    });
  });

  it("rejects future, ancient and malformed dates", () => {
    expect(childInputSchema.safeParse({ firstName: "آدم", birthDate: "2999-01-01" }).success).toBe(false);
    expect(childInputSchema.safeParse({ firstName: "آدم", birthDate: "1999-12-31" }).success).toBe(false);
    expect(childInputSchema.safeParse({ firstName: "آدم", birthDate: "14/03/2018" }).success).toBe(false);
    expect(childInputSchema.safeParse({ firstName: "", birthDate: "2018-03-14" }).success).toBe(false);
  });
});
