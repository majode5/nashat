import { z } from "zod";
import { getMessages } from "@/i18n";
import { israeliPhoneSchema } from "@/validators/common";
import { PAYMENT_OPTIONS } from "../domain/booking";

const t = getMessages().bookings.errors;

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

/** The parent's booking form. */
export const createBookingSchema = z.object({
  childId: z.uuid({ error: t.chooseChild }),
  option: z.enum(PAYMENT_OPTIONS, { error: t.chooseOption }),
  method: z.enum(["card", "bit"]).catch("card"),
  notes: z.preprocess(blankToUndefined, z.string().trim().max(1000, { error: t.notesTooLong }).optional()),
  /** Only asked for when the account has no phone yet. */
  phone: z.preprocess(blankToUndefined, israeliPhoneSchema.optional()),
  consent: z.literal("on", { error: t.consentRequired }),
  idempotencyKey: z.uuid(),
});
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

/** Paying again for an unpaid online booking. */
export const payBookingSchema = z.object({
  bookingId: z.uuid(),
  method: z.enum(["card", "bit"]).catch("card"),
});

export const bookingIdSchema = z.uuid();

/** Instructor commands on a booking. */
export const instructorCommandSchema = z.object({
  bookingId: z.uuid(),
  command: z.enum(["confirm", "reject", "cancel", "record_payment"]),
  reason: z.preprocess(blankToUndefined, z.string().trim().max(1000, { error: t.notesTooLong }).optional()),
  /** Refund in ₪ when canceling a paid booking (blank = refund everything paid online). */
  refund: z.preprocess(
    (value) => (typeof value === "string" ? blankToUndefined(value.replace(/[,\s₪]/g, "")) : value),
    z.coerce
      .number({ error: t.refundAmount })
      .min(0, { error: t.refundAmount })
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, { error: t.refundAmount })
      .transform((value) => Math.round(value * 100))
      .optional(),
  ),
});
export type InstructorCommandInput = z.infer<typeof instructorCommandSchema>;
