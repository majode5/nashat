import { brandConfig, buildBrandCssVariables, buildBrandStylesheet, renderLogoMarkSvg } from "./index";

/** WCAG 2.x relative luminance / contrast ratio. */
function luminance(hex: string): number {
  const channels = hex
    .replace("#", "")
    .match(/../g)!
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const AA_TEXT = 4.5;
const { colors } = brandConfig;

describe("brand configuration", () => {
  it("uses the official Arabic brand name", () => {
    expect(brandConfig.name.primary).toBe("نشاط");
  });

  it.each([
    ["primary button text", "#ffffff", colors.primary[700]],
    ["accent button text", "#ffffff", colors.accent[700]],
    ["danger button text", "#ffffff", colors.danger.strong],
    ["body text on background", colors.neutral[900], colors.background],
    ["muted text on surface", colors.neutral[600], colors.surface],
    ["muted text on background", colors.neutral[600], colors.background],
    ["subtle text on surface", colors.neutral[500], colors.surface],
    ["secondary button text", colors.primary[800], colors.primary[50]],
    ["success badge", colors.success.strong, colors.success.soft],
    ["warning badge", colors.warning.strong, colors.warning.soft],
    ["danger badge", colors.danger.strong, colors.danger.soft],
    ["info badge", colors.info.strong, colors.info.soft],
    ["accent badge", colors.accent[800], colors.accent[50]],
  ])("meets WCAG AA contrast for %s", (_label, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("produces CSS variables for every palette step and token", () => {
    const vars = buildBrandCssVariables(brandConfig);
    expect(vars["--brand-primary-700"]).toBe(colors.primary[700]);
    expect(vars["--brand-accent-50"]).toBe(colors.accent[50]);
    expect(vars["--brand-danger-soft"]).toBe(colors.danger.soft);
    expect(vars["--brand-font-display"]).toContain(brandConfig.typography.display.family);
    expect(vars["--brand-radius-xl"]).toBe(brandConfig.radii.xl);
    expect(Object.keys(vars).filter((k) => k.startsWith("--brand-neutral-"))).toHaveLength(11);
  });

  it("serializes a :root stylesheet without characters that could break out of <style>", () => {
    const css = buildBrandStylesheet(brandConfig);
    expect(css.startsWith(":root{")).toBe(true);
    expect(css).not.toMatch(/<|>/);
  });

  it("renders the logo mark SVG in brand colors", () => {
    const svg = renderLogoMarkSvg();
    expect(svg).toContain('viewBox="0 0 64 64"');
    expect(svg).toContain(brandConfig.logo.background);
    expect(svg).toContain(brandConfig.logo.ball);
    expect(renderLogoMarkSvg(brandConfig.logo, { transparent: true })).not.toContain("<rect");
  });
});
