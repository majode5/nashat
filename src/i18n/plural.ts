import { defaultLocale, localeSettings, type Locale } from "@/config/i18n";

/**
 * Plural forms of one phrase. Arabic distinguishes all six CLDR categories:
 * zero (0), one (1), two (2), few (3–10), many (11–99), other (100+, …).
 * `{n}` is replaced with the count.
 */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

const rulesCache = new Map<Locale, Intl.PluralRules>();

function pluralRules(locale: Locale): Intl.PluralRules {
  let rules = rulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(localeSettings[locale].intlLocale);
    rulesCache.set(locale, rules);
  }
  return rules;
}

/** Picks the grammatically correct form for `count`, e.g. 3 → "3 دورات", 11 → "11 دورة". */
export function plural(count: number, forms: PluralForms, locale: Locale = defaultLocale): string {
  const category = pluralRules(locale).select(count);
  const template = forms[category] ?? forms.other;
  return template.replace("{n}", String(count));
}
