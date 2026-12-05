import { z } from "zod";

/**
 * Typed registry of admin-editable platform settings stored in the
 * `platform_settings` table. Each key has a Zod schema that validates values
 * read from or written to the database, so a malformed edit in the admin
 * dashboard can never break pricing or billing logic.
 *
 * Initial values are seeded by database/seeds/0001_reference_data.sql.
 * To add a setting: add it here, seed it, and document it in BUSINESS_RULES.md.
 */
export const platformSettingSchemas = {
  "billing.commission_rate_bps": z.number().int().min(0).max(10_000),
  "billing.reverse_commission_on_cancel": z.boolean(),
  "bookings.payment_hold_minutes": z
    .number()
    .int()
    .min(5)
    .max(24 * 60),
  "trial.enabled": z.boolean(),
  "trial.duration_months": z.number().int().min(0).max(36),
  "trial.reminder_days_before_end": z.array(z.number().int().positive().max(365)).max(10),
  "courses.require_admin_approval": z.boolean(),
  "messaging.contact_restrictions_enabled": z.boolean(),
  "messaging.response_reminder_hours": z
    .number()
    .int()
    .min(1)
    .max(24 * 14),
} as const;

export type PlatformSettingKey = keyof typeof platformSettingSchemas;
export type PlatformSettingValue<K extends PlatformSettingKey> = z.infer<(typeof platformSettingSchemas)[K]>;
export type PlatformSettings = { [K in PlatformSettingKey]: PlatformSettingValue<K> };

export const platformSettingKeys = Object.keys(platformSettingSchemas) as PlatformSettingKey[];

/** Validates a raw value for a given key; throws a descriptive error if invalid. */
export function parsePlatformSetting<K extends PlatformSettingKey>(
  key: K,
  raw: unknown,
): PlatformSettingValue<K> {
  const result = platformSettingSchemas[key].safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid value for platform setting "${key}": ${z.prettifyError(result.error)}`);
  }
  return result.data as PlatformSettingValue<K>;
}
