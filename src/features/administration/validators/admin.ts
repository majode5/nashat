import { z } from "zod";
import { isCategoryIconKey } from "@/features/categories";
import { getMessages } from "@/i18n";
import { shekelsToAgorot } from "@/utils/money";

const t = getMessages().admin;

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max, { error: t.common.generic }).optional());

/** A checkbox: "on" when ticked, absent otherwise. */
const checkbox = z.preprocess((value) => value === "on" || value === "true" || value === true, z.boolean());

const reason = optionalText(1000);
const reference = z.preprocess(
  blankToUndefined,
  z
    .string({ error: t.common.referenceRequired })
    .trim()
    .min(1, { error: t.common.referenceRequired })
    .max(200),
);

/** Amount in ₪ (up to 2 decimals) → agorot. */
const shekels = (message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" ? blankToUndefined(value.replace(/[,\s₪]/g, "")) : value),
    z.coerce
      .number({ error: message })
      .min(0, { error: message })
      .max(1_000_000, { error: message })
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, { error: message })
      .transform(shekelsToAgorot),
  );

const sortOrder = z.preprocess(
  (value) => blankToUndefined(value) ?? 0,
  z.coerce.number().int().min(-1000).max(1000),
);

const nameAr = z
  .string({ error: t.catalog.nameRequired })
  .trim()
  .min(2, { error: t.catalog.nameRequired })
  .max(80);
const nameOther = optionalText(80);
const slug = z
  .string({ error: t.catalog.slugInvalid })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: t.catalog.slugInvalid })
  .max(60, { error: t.catalog.slugInvalid });

// --- Moderation ------------------------------------------------------------------

export const instructorCommandSchema = z.object({
  instructorId: z.uuid(),
  action: z.enum(["approve", "reject", "suspend", "reinstate"]),
  reason,
});
export type InstructorCommandInput = z.infer<typeof instructorCommandSchema>;

export const courseCommandSchema = z.object({
  courseId: z.uuid(),
  action: z.enum(["approve", "reject", "suspend", "reinstate"]),
  reason,
});
export type CourseCommandInput = z.infer<typeof courseCommandSchema>;

export const accountCommandSchema = z.object({
  userId: z.uuid(),
  action: z.enum(["suspend", "reactivate"]),
  reason,
});
export type AccountCommandInput = z.infer<typeof accountCommandSchema>;

export const adminBookingCancelSchema = z.object({
  bookingId: z.uuid(),
  reason,
  /** Refund in ₪ (blank = everything paid online). */
  refund: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    shekels(getMessages().bookings.errors.refundAmount).optional(),
  ),
});
export type AdminBookingCancelInput = z.infer<typeof adminBookingCancelSchema>;

// --- Finance ---------------------------------------------------------------------

export const payoutSchema = z.object({
  instructorId: z.uuid(),
  reference,
  notes: optionalText(1000),
});
export type PayoutInput = z.infer<typeof payoutSchema>;

export const instructorPaymentSchema = z.object({
  instructorId: z.uuid(),
  amount: shekels(t.finance.invalidAmount("")).refine((value) => value > 0, {
    error: t.finance.invalidAmount(""),
  }),
  reference,
});
export type InstructorPaymentInput = z.infer<typeof instructorPaymentSchema>;

export const refundCommandSchema = z.discriminatedUnion("action", [
  z.object({ refundId: z.uuid(), action: z.literal("retry") }),
  z.object({ refundId: z.uuid(), action: z.literal("manual"), reference }),
]);
export type RefundCommandInput = z.infer<typeof refundCommandSchema>;

// --- Catalog ---------------------------------------------------------------------

const names = { nameAr, nameHe: nameOther, nameEn: nameOther };

export const categorySchema = z.object({
  id: z.preprocess(blankToUndefined, z.uuid().optional()),
  slug,
  ...names,
  description: optionalText(300),
  icon: z.string().refine(isCategoryIconKey, { error: t.common.generic }),
  sortOrder,
  isActive: checkbox,
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const regionSchema = z.object({
  id: z.preprocess(blankToUndefined, z.uuid().optional()),
  slug,
  ...names,
  sortOrder,
  isActive: checkbox,
});
export type RegionInput = z.infer<typeof regionSchema>;

const coordinate = (limit: number) =>
  z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: t.common.generic }).min(-limit).max(limit).optional(),
  );

export const locationSchema = z.object({
  id: z.preprocess(blankToUndefined, z.uuid().optional()),
  regionId: z.uuid({ error: t.catalog.regionInactive }),
  slug,
  ...names,
  latitude: coordinate(90),
  longitude: coordinate(180),
  sortOrder,
  isActive: checkbox,
});
export type LocationInput = z.infer<typeof locationSchema>;

// --- Pricing ---------------------------------------------------------------------

const price = shekels(t.settings.invalid);

export const planSchema = z.object({
  id: z.uuid(),
  ...names,
  description: optionalText(200),
  price,
  maxCourses: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ error: t.settings.invalid })
      .int({ error: t.settings.invalid })
      .min(1)
      .max(1000)
      .optional(),
  ),
  sortOrder,
  isActive: checkbox,
});
export type PlanInput = z.infer<typeof planSchema>;

export const addonSchema = z.object({
  id: z.uuid(),
  ...names,
  description: optionalText(200),
  price,
  isActive: checkbox,
});
export type AddonInput = z.infer<typeof addonSchema>;
