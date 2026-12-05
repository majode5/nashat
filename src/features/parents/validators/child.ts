import { z } from "zod";
import { getMessages } from "@/i18n";
import { todayIsoDate } from "@/utils/format";
import { requiredText, slugSchema, uuidSchema } from "@/validators/common";
import { MIN_CHILD_BIRTH_DATE } from "../domain/children";

const t = getMessages();

export const childInputSchema = z.object({
  firstName: requiredText(1, 60),
  birthDate: z.iso
    .date({ error: t.validation.required })
    .refine((date) => date >= MIN_CHILD_BIRTH_DATE, { error: t.account.children.birthDateTooOld })
    .refine((date) => date <= todayIsoDate(), { error: t.account.children.birthDateFuture }),
});
export type ChildInput = z.infer<typeof childInputSchema>;

export const childUpdateSchema = childInputSchema.extend({ childId: uuidSchema });
export const childDeleteSchema = z.object({ childId: uuidSchema });

/** Home town (empty = not set). */
export const parentSettingsSchema = z.object({
  city: z.preprocess((value) => (value === "" ? undefined : value), slugSchema.optional()),
});
