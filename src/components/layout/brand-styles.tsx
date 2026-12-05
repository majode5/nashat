import { brandConfig, buildBrandStylesheet } from "@/config/brand";

/**
 * Injects brand design tokens as CSS variables. Rendered once in <head> by the
 * root layout, server-side — no flash of unstyled content.
 * The content is generated from our own configuration, never from user input.
 */
export function BrandStyles() {
  return <style id="brand-tokens" dangerouslySetInnerHTML={{ __html: buildBrandStylesheet(brandConfig) }} />;
}
