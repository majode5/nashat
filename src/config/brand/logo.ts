import { brandConfig } from "./brand.config";

/**
 * Logo mark geometry — shared by the React <LogoMark> component and the SVG
 * route that serves the favicon, so both always render the same mark.
 *
 * Concept: the Arabic letter «ن» (the first letter of «نشاط»). Its bowl doubles
 * as an open, supportive curve (a trampoline / a caring hand) and its dot is a
 * bouncing ball in the accent color — activity, play and movement. The ball sits
 * slightly off-center to suggest motion. Simple enough to stay legible at 16px.
 */
export const logoGeometry = {
  viewBox: "0 0 64 64",
  size: 64,
  cornerRadius: 18,
  strokeWidth: 7,
  /** Bowl of «ن». */
  bowlPath: "M13 28C13 41 21.5 48.5 32 48.5C42.5 48.5 51 41 51 28",
  /** The dot of «ن» rendered as a ball. */
  ball: { cx: 34.5, cy: 19, r: 7 },
} as const;

export interface LogoMarkColors {
  background: string;
  stroke: string;
  ball: string;
}

/**
 * Renders the logo mark as a standalone SVG string (favicon, e-mails, OG images).
 * @param transparent - omit the rounded background tile (for use on colored surfaces)
 */
export function renderLogoMarkSvg(
  colors: LogoMarkColors = brandConfig.logo,
  { transparent = false }: { transparent?: boolean } = {},
): string {
  const g = logoGeometry;
  const tile = transparent
    ? ""
    : `<rect width="${g.size}" height="${g.size}" rx="${g.cornerRadius}" fill="${colors.background}"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${g.viewBox}" role="img" aria-label="${brandConfig.name.primary}">`,
    tile,
    `<path d="${g.bowlPath}" fill="none" stroke="${colors.stroke}" stroke-width="${g.strokeWidth}" stroke-linecap="round"/>`,
    `<circle cx="${g.ball.cx}" cy="${g.ball.cy}" r="${g.ball.r}" fill="${colors.ball}"/>`,
    `</svg>`,
  ].join("");
}
