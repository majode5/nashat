import { createBookingSchema, instructorCommandSchema } from "../validators/booking";

const id = "d0000000-0000-4000-8000-000000000301";
const key = "6f1c3c1e-8a3b-4b5e-9a1d-2f9f6b9e1a10";

describe("createBookingSchema", () => {
  const valid = {
    childId: id,
    option: "full_online",
    method: "bit",
    notes: " ",
    consent: "on",
    idempotencyKey: key,
  };

  it("accepts a complete form and drops blank optional fields", () => {
    const result = createBookingSchema.parse({ ...valid, phone: "" });
    expect(result).toMatchObject({ option: "full_online", method: "bit" });
    expect(result.notes).toBeUndefined();
    expect(result.phone).toBeUndefined();
  });

  it("falls back to card for an unknown method", () => {
    expect(createBookingSchema.parse({ ...valid, method: "cash" }).method).toBe("card");
  });

  it("requires consent, a child and a valid option", () => {
    const result = createBookingSchema.safeParse({
      ...valid,
      consent: undefined,
      childId: "",
      option: "crypto",
    });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["consent", "childId", "option"]));
  });

  it("validates the phone when given", () => {
    expect(createBookingSchema.safeParse({ ...valid, phone: "123" }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...valid, phone: "050-123-4567" }).success).toBe(true);
  });
});

describe("instructorCommandSchema", () => {
  const base = { bookingId: id, command: "cancel" };

  it("converts the refund from shekels to agorot", () => {
    expect(instructorCommandSchema.parse({ ...base, refund: "₪ 1,250.5" }).refund).toBe(125050);
    expect(instructorCommandSchema.parse({ ...base, refund: "0" }).refund).toBe(0);
  });

  it("treats a blank refund as 'refund everything'", () => {
    expect(instructorCommandSchema.parse({ ...base, refund: "" }).refund).toBeUndefined();
  });

  it("rejects negative, fractional-agorot or non-numeric refunds", () => {
    for (const refund of ["-1", "10.555", "abc"]) {
      expect(instructorCommandSchema.safeParse({ ...base, refund }).success).toBe(false);
    }
  });

  it("only accepts known commands", () => {
    expect(instructorCommandSchema.safeParse({ ...base, command: "delete" }).success).toBe(false);
  });
});
