import { defaultCurrency, defaultLocale, defaultTimeZone, localeSettings, type Locale } from "@/config/i18n";

/** Resolves the Intl locale tag for an app locale (e.g. "ar" → "ar-u-nu-latn"). */
export function intlLocale(locale: Locale = defaultLocale): string {
  return localeSettings[locale].intlLocale;
}

export { defaultCurrency, defaultTimeZone };
