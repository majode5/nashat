import { z } from "zod";
import { getMessages } from "@/i18n";

/**
 * Shared Zod primitives reused by feature validators.
 * Feature-specific schemas live in `src/features/<feature>/validators`.
 * Error messages are Arabic (from the message catalog) because they are shown
 * directly next to form fields.
 */
const t = getMessages().validation;

export const uuidSchema = z.uuid({ error: t.invalidId });

/** Required trimmed text with length bounds. */
export function requiredText(min: number, max: number) {
  return z
    .string({ error: t.required })
    .trim()
    .min(1, { error: t.required })
    .min(min, { error: t.tooShort(min) })
    .max(max, { error: t.tooLong(max) });
}

/** Optional text: empty strings become `undefined`. */
export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, { error: t.tooLong(max) })
    .transform((value) => (value === "" ? undefined : value))
    .optional();
}

/**
 * Israeli phone number. Accepts local (05X-XXXXXXX, 0X-XXXXXXX) and
 * international (+972…) formats with spaces/dashes; normalizes to E.164.
 */
export const israeliPhoneSchema = z
  .string({ error: t.required })
  .trim()
  .transform((value) => value.replace(/[\s\-()]/g, ""))
  .refine((value) => /^(?:\+972|0)(?:5\d{8}|[2-489]\d{7}|7\d{8})$/.test(value), { error: t.invalidPhone })
  .transform((value) => (value.startsWith("0") ? `+972${value.slice(1)}` : value));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: t.invalidEmail }));

/** Positive integer amount in agorot. */
export const agorotSchema = z.number().int().positive({ error: t.positivePrice });

/** Calendar date "YYYY-MM-DD". */
export const isoDateSchema = z.iso.date();

/** Time of day "HH:MM". */
export const timeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** URL-safe slug (lowercase latin, digits, single dashes). */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(120);

/** Localized text object; Arabic is mandatory (mirrors DB `is_localized_text`). */
export const localizedTextSchema = z.strictObject({
  ar: z.string().trim().min(1),
  he: z.string().trim().min(1).optional(),
  en: z.string().trim().min(1).optional(),
});
