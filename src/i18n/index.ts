import { defaultLocale, type Locale } from "@/config/i18n";
import { ar } from "./messages/ar";

/**
 * Message catalog access.
 * Usage (server or client): `const t = getMessages(); t.common.loading`.
 * A full i18n library is intentionally not used yet: one locale does not
 * justify it, and this API can be backed by one later without changing callers.
 */

/** Widens literal string types so other locales can provide different text with the same shape. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : { readonly [K in keyof T]: Widen<T[K]> };

export type Messages = Widen<typeof ar>;

const catalogs: Record<Locale, Messages> = { ar };

export function getMessages(locale: Locale = defaultLocale): Messages {
  return catalogs[locale];
}
