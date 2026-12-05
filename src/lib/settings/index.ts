import "server-only";
import { cache } from "react";
import {
  parsePlatformSetting,
  type PlatformSettingKey,
  type PlatformSettingValue,
} from "@/config/platform-settings";
import { withPublicScope } from "@/lib/db";

/** Values used when a setting row is missing or invalid (same as the reference seed). */
const FALLBACKS: { [K in PlatformSettingKey]: PlatformSettingValue<K> } = {
  "billing.commission_rate_bps": 1000,
  "billing.reverse_commission_on_cancel": true,
  "bookings.payment_hold_minutes": 30,
  "trial.enabled": true,
  "trial.duration_months": 6,
  "trial.reminder_days_before_end": [30, 7, 1],
  "courses.require_admin_approval": true,
  "messaging.contact_restrictions_enabled": false,
  "messaging.response_reminder_hours": 24,
};

const loadPublicSettings = cache(async (): Promise<Map<string, unknown>> => {
  const rows = await withPublicScope((tx) =>
    tx.query<{ key: string; value: unknown }>(
      "select key, value from public.platform_settings where is_public",
    ),
  );
  return new Map(rows.map((row) => [row.key, row.value]));
});

/**
 * Reads an admin-editable setting that is marked public (is_public). Values
 * are validated (config/platform-settings.ts); a missing or malformed row
 * falls back to the documented default instead of breaking the page. The
 * database functions read the same rows, so both layers agree.
 */
export async function getPublicSetting<K extends PlatformSettingKey>(
  key: K,
): Promise<PlatformSettingValue<K>> {
  const settings = await loadPublicSettings();
  if (!settings.has(key)) return FALLBACKS[key];
  try {
    return parsePlatformSetting(key, settings.get(key));
  } catch (error) {
    console.warn(error);
    return FALLBACKS[key];
  }
}
