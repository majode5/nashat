import { brandConfig } from "@/config/brand";
import { getPublicEnv } from "@/config/env";

/**
 * Site-level settings derived from brand + environment. Business values
 * (prices, commission, trial length) are NOT here: they live in the database
 * and are edited from the administrator dashboard.
 */
export function getSiteConfig() {
  return {
    name: brandConfig.name.primary,
    tagline: brandConfig.tagline,
    description: brandConfig.description,
    url: getPublicEnv().NEXT_PUBLIC_SITE_URL,
  } as const;
}
