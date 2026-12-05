import { z } from "zod";

export const planCodeSchema = z.string().regex(/^[a-z][a-z0-9_]{0,40}$/);

export const startTrialSchema = z.object({
  plan: planCodeSchema,
  bookingAddon: z.preprocess((value) => value === "on" || value === "true", z.boolean()),
});

export const toggleSchema = z.enum(["on", "off"]).transform((value) => value === "on");
