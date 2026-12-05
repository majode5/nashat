import type { Locale } from "@/config/i18n";
import { agorotToShekels, type Agorot } from "@/utils/money";
import { defaultCurrency, intlLocale } from "./intl";

/**
 * Formats an agorot amount as Israeli shekels, e.g. 50000 → "500 ₪".
 * Whole amounts are shown without decimals; fractional amounts with two.
 * Directional formatting marks inserted by Intl are stripped so the value
 * renders predictably inside RTL text.
 */
export function formatPrice(amount: Agorot, locale?: Locale): string {
  const shekels = agorotToShekels(amount);
  const isWhole = Number.isInteger(shekels);
  const formatted = new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: defaultCurrency,
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(shekels);
  return stripBidiMarks(formatted);
}

/** Removes Unicode bidi control characters (LRM, RLM, ALM, isolates). */
export function stripBidiMarks(value: string): string {
  return value
    .replace(/[‎‏؜⁦-⁩]/g, "")
    .replace(/ /g, " ")
    .trim();
}
