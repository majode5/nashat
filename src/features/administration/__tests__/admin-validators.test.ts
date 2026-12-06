import {
  adminBookingCancelSchema,
  categorySchema,
  instructorPaymentSchema,
  locationSchema,
  payoutSchema,
  planSchema,
  refundCommandSchema,
} from "../validators/admin";

const ID = "d0000000-0000-4000-8000-000000000101";

describe("admin validators", () => {
  it("parses a category form (checkbox, slug, icon allow-list)", () => {
    const parsed = categorySchema.parse({
      slug: "Robotics-Club",
      nameAr: "روبوتات",
      nameHe: "",
      icon: "music",
      sortOrder: "",
    });
    expect(parsed).toMatchObject({ slug: "robotics-club", nameAr: "روبوتات", isActive: false, sortOrder: 0 });
    expect(parsed.nameHe).toBeUndefined();
    expect(categorySchema.safeParse({ slug: "bad slug", nameAr: "اسم", icon: "music" }).success).toBe(false);
    expect(categorySchema.safeParse({ slug: "ok", nameAr: "اسم", icon: "not-an-icon" }).success).toBe(false);
    expect(categorySchema.safeParse({ slug: "ok", nameAr: "ا", icon: "music" }).success).toBe(false);
  });

  it("parses optional coordinates of a city", () => {
    const parsed = locationSchema.parse({
      regionId: ID,
      slug: "taibe",
      nameAr: "الطيبة",
      latitude: "32.26",
      longitude: "",
      isActive: "on",
    });
    expect(parsed).toMatchObject({ latitude: 32.26, isActive: true });
    expect(parsed.longitude).toBeUndefined();
    expect(
      locationSchema.safeParse({ regionId: ID, slug: "x", nameAr: "اسم", latitude: "200" }).success,
    ).toBe(false);
  });

  it("converts plan prices to agorot and blank limits to unlimited", () => {
    const parsed = planSchema.parse({
      id: ID,
      nameAr: "أساسية",
      price: "12.50",
      maxCourses: "",
      isActive: "on",
    });
    expect(parsed).toMatchObject({ price: 1250, isActive: true });
    expect(parsed.maxCourses).toBeUndefined();
    expect(planSchema.safeParse({ id: ID, nameAr: "أساسية", price: "1.234" }).success).toBe(false);
    expect(planSchema.safeParse({ id: ID, nameAr: "أساسية", price: "10", maxCourses: "0" }).success).toBe(
      false,
    );
  });

  it("requires a reference for payouts and manual refunds", () => {
    expect(payoutSchema.safeParse({ instructorId: ID, reference: " " }).success).toBe(false);
    expect(payoutSchema.parse({ instructorId: ID, reference: "BANK-1" })).toMatchObject({
      reference: "BANK-1",
    });
    expect(refundCommandSchema.safeParse({ refundId: ID, action: "manual" }).success).toBe(false);
    expect(refundCommandSchema.parse({ refundId: ID, action: "retry" })).toEqual({
      refundId: ID,
      action: "retry",
    });
  });

  it("accepts positive instructor payments in ₪", () => {
    expect(instructorPaymentSchema.parse({ instructorId: ID, amount: "₪40", reference: "r" }).amount).toBe(
      4000,
    );
    expect(instructorPaymentSchema.safeParse({ instructorId: ID, amount: "0", reference: "r" }).success).toBe(
      false,
    );
  });

  it("treats a blank refund as 'everything paid online'", () => {
    expect(adminBookingCancelSchema.parse({ bookingId: ID, refund: "" }).refund).toBeUndefined();
    expect(adminBookingCancelSchema.parse({ bookingId: ID, refund: "100" }).refund).toBe(10000);
  });
});
