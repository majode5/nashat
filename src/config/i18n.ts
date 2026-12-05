/**
 * Internationalization configuration.
 *
 * Launch scope: Arabic only. The structure is ready for Hebrew and English:
 *  1. add the locale to `supportedLocales`
 *  2. add `src/i18n/messages/<locale>.ts` satisfying the `Messages` type
 *  3. add DB translations (localized JSON columns already accept "he"/"en")
 * No component needs to change, because UI text is read from message catalogs
 * and formatting goes through `src/utils/format`.
 */
export const supportedLocales = ["ar"] as const;
export type Locale = (typeof supportedLocales)[number];

/** Locales planned for later releases (documentation/type-level only). */
export type PlannedLocale = "he" | "en";

export const defaultLocale: Locale = "ar";

export const localeSettings: Record<Locale, { dir: "rtl" | "ltr"; htmlLang: string; intlLocale: string }> = {
  ar: {
    dir: "rtl",
    htmlLang: "ar",
    // Arabic with Western (Latin) digits — the common convention in Israel.
    intlLocale: "ar-u-nu-latn",
  },
};

export const defaultCurrency = "ILS" as const;
export const defaultTimeZone = "Asia/Jerusalem" as const;
