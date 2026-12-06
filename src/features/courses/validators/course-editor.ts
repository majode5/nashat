import { z } from "zod";
import { getMessages } from "@/i18n";
import { optionalText, requiredText } from "@/validators/common";
import { shekelsToAgorot } from "@/utils/money";
import type { DayOfWeek } from "@/utils/format";

const t = getMessages().dashboard.editor.errors;
const v = getMessages().validation;

import { MAX_WEEKLY_SLOTS } from "../domain/schedule";

export { MAX_WEEKLY_SLOTS };
export const MAX_PRICE_SHEKELS = 100_000;

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalInt = (min: number, max: number, message: string) =>
  z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ error: message })
      .int({ error: message })
      .min(min, { error: message })
      .max(max, { error: message })
      .optional(),
  );

const optionalSlug = z.preprocess(
  blankToUndefined,
  z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .optional(),
);

const optionalDate = z.preprocess(blankToUndefined, z.iso.date({ error: t.date }).optional());

/** An optional ₪ amount (accepts "1,200", "₪ 99.5"), converted to agorot. */
const optionalShekels = (message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" ? blankToUndefined(value.replace(/[,\s₪]/g, "")) : value),
    z.coerce
      .number({ error: message })
      .positive({ error: message })
      .max(MAX_PRICE_SHEKELS, { error: message })
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, { error: message })
      .transform(shekelsToAgorot)
      .optional(),
  );

/** A checkbox: "on" when ticked, absent otherwise. */
const checkbox = z.preprocess((value) => value === "on" || value === "true" || value === true, z.boolean());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: t.schedule });

export const scheduleSlotSchema = z
  .object({
    day: z.coerce
      .number()
      .int()
      .min(0)
      .max(6)
      .transform((day) => day as DayOfWeek),
    start: time,
    end: time,
  })
  .refine((slot) => slot.end > slot.start, { error: t.schedule });

/** Weekly slots arrive as one JSON field ("schedule") maintained by the editor. */
const scheduleSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") return [];
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  },
  z
    .array(scheduleSlotSchema, { error: t.schedule })
    .max(MAX_WEEKLY_SLOTS, { error: t.tooManySlots })
    .refine((slots) => new Set(slots.map((s) => `${s.day}-${s.start}`)).size === slots.length, {
      error: t.schedule,
    }),
);

/**
 * Course editor input. Drafts may be incomplete, so every field except the
 * title is optional here — but anything entered must be valid. Completeness
 * for publication is checked separately (domain/publication.ts + database).
 */
export const courseEditorSchema = z
  .object({
    title: requiredText(3, 140),
    summary: optionalText(280),
    description: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .min(20, { error: v.tooShort(20) })
        .max(8000, { error: v.tooLong(8000) })
        .optional(),
    ),
    category: optionalSlug,
    city: optionalSlug,
    venueName: optionalText(140),
    venueAddress: optionalText(240),
    minAge: optionalInt(0, 18, t.age),
    maxAge: optionalInt(0, 18, t.age),
    price: optionalShekels(t.price),
    capacity: optionalInt(1, 500, t.capacity),
    startDate: optionalDate,
    endDate: optionalDate,
    sessionsCount: optionalInt(1, 1000, t.sessions),
    schedule: scheduleSchema,
    bookingEnabled: checkbox,
    allowCash: checkbox,
    deposit: optionalShekels(getMessages().bookings.errors.depositTooHigh),
  })
  .superRefine((input, ctx) => {
    if (input.minAge !== undefined && input.maxAge !== undefined && input.minAge > input.maxAge) {
      ctx.addIssue({ code: "custom", path: ["maxAge"], message: t.ageRange });
    }
    if (input.deposit !== undefined && input.price !== undefined && input.deposit >= input.price) {
      ctx.addIssue({
        code: "custom",
        path: ["deposit"],
        message: getMessages().bookings.errors.depositTooHigh,
      });
    }
    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: t.dateRange });
    }
  });

export type CourseEditorInput = z.infer<typeof courseEditorSchema>;

/** Save as draft, or save and submit for publication. */
export const courseIntentSchema = z.enum(["save", "submit"]).catch("save");
