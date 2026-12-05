import { z } from "zod";
import { getMessages } from "@/i18n";
import { emailSchema, israeliPhoneSchema, optionalText, requiredText } from "@/validators/common";

const t = getMessages().account.instructor;
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

/** The instructor's own editable profile fields (approval/status are admin-only). */
export const ownInstructorProfileSchema = z.object({
  kind: z.enum(["individual", "center"]),
  displayName: requiredText(2, 120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, { error: t.slugInvalid })
    .max(60, { error: t.slugInvalid })
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: t.slugInvalid }),
  headline: optionalText(160),
  bio: optionalText(4000),
  yearsExperience: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: t.invalidYears })
      .int({ error: t.invalidYears })
      .min(0, { error: t.invalidYears })
      .max(80, { error: t.invalidYears })
      .optional(),
  ),
  city: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .optional(),
  ),
  publicPhone: z.preprocess(emptyToUndefined, israeliPhoneSchema.optional()),
  publicWhatsapp: z.preprocess(emptyToUndefined, israeliPhoneSchema.optional()),
  publicEmail: z.preprocess(emptyToUndefined, emailSchema.optional()),
  websiteUrl: z.preprocess(
    emptyToUndefined,
    z
      .url({ protocol: /^https$/, error: t.invalidUrl })
      .max(300, { error: t.invalidUrl })
      .optional(),
  ),
  showContactInfo: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
});
export type OwnInstructorProfileInput = z.infer<typeof ownInstructorProfileSchema>;
