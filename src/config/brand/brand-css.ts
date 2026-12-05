import type { BrandConfig, ColorScale } from "./brand.types";

/**
 * Converts the brand configuration into CSS custom properties.
 *
 * The root layout injects the result into <head>; `globals.css` maps these
 * variables onto Tailwind theme tokens (`@theme inline`). Result: editing
 * brand.config.ts restyles the entire app without touching CSS.
 */
export function buildBrandCssVariables(brand: BrandConfig): Record<string, string> {
  const vars: Record<string, string> = {};

  const addScale = (name: string, scale: ColorScale) => {
    for (const [step, value] of Object.entries(scale)) {
      vars[`--brand-${name}-${step}`] = value;
    }
  };
  addScale("primary", brand.colors.primary);
  addScale("accent", brand.colors.accent);
  addScale("neutral", brand.colors.neutral);

  for (const tone of ["success", "warning", "danger", "info"] as const) {
    vars[`--brand-${tone}`] = brand.colors[tone].strong;
    vars[`--brand-${tone}-soft`] = brand.colors[tone].soft;
  }

  vars["--brand-background"] = brand.colors.background;
  vars["--brand-surface"] = brand.colors.surface;

  const fontStack = (font: BrandConfig["typography"]["display"]) =>
    [`"${font.family}"`, ...font.fallback.map((f) => (f.includes(" ") ? `"${f}"` : f))].join(", ");
  vars["--brand-font-display"] = fontStack(brand.typography.display);
  vars["--brand-font-body"] = fontStack(brand.typography.body);

  for (const [size, value] of Object.entries(brand.radii)) {
    vars[`--brand-radius-${size}`] = value;
  }

  return vars;
}

/** Serializes the variables as a `:root { … }` rule. */
export function buildBrandStylesheet(brand: BrandConfig): string {
  const body = Object.entries(buildBrandCssVariables(brand))
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
  return `:root{${body}}`;
}
