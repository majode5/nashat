import { defaultLocale, type Locale } from "@/config/i18n";
import type { LocalizedText } from "@/types/common";

/**
 * Reads a localized JSONB value in the requested locale, falling back to
 * Arabic (always present, enforced by the database).
 */
export function localize(text: LocalizedText | null | undefined, locale: Locale = defaultLocale): string {
  if (!text) return "";
  return text[locale] ?? text.ar;
}
