import {
  emailSchema,
  israeliPhoneSchema,
  localizedTextSchema,
  requiredText,
  timeOfDaySchema,
} from "./common";

describe("shared validators", () => {
  it.each([
    ["050-123-4567", "+972501234567"],
    ["0501234567", "+972501234567"],
    ["+972 52 765 4321", "+972527654321"],
    ["04-6123456", "+97246123456"],
  ])("normalizes Israeli phone %s", (input, expected) => {
    expect(israeliPhoneSchema.parse(input)).toBe(expected);
  });

  it.each(["12345", "0601234567", "+1 555 123 4567", "05012345678"])("rejects invalid phone %s", (input) => {
    expect(israeliPhoneSchema.safeParse(input).success).toBe(false);
  });

  it("returns Arabic error messages", () => {
    const result = israeliPhoneSchema.safeParse("123");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("رقم الهاتف غير صالح");
  });

  it("validates required text bounds after trimming", () => {
    const title = requiredText(3, 10);
    expect(title.parse("  سباحة  ")).toBe("سباحة");
    expect(title.safeParse("   ").success).toBe(false);
    expect(title.safeParse("أب").success).toBe(false);
    expect(title.safeParse("أ".repeat(11)).success).toBe(false);
  });

  it("normalizes e-mails", () => {
    expect(emailSchema.parse(" Coach@Example.COM ")).toBe("coach@example.com");
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });

  it("requires Arabic in localized text and rejects unknown locales", () => {
    expect(localizedTextSchema.safeParse({ ar: "سباحة" }).success).toBe(true);
    expect(localizedTextSchema.safeParse({ en: "Swimming" }).success).toBe(false);
    expect(localizedTextSchema.safeParse({ ar: "سباحة", fr: "Natation" }).success).toBe(false);
  });

  it("validates times of day", () => {
    expect(timeOfDaySchema.safeParse("09:30").success).toBe(true);
    expect(timeOfDaySchema.safeParse("24:00").success).toBe(false);
  });
});
