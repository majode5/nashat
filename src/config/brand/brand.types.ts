/**
 * Type definitions for the centralized brand configuration.
 * Changing the brand = editing `brand.config.ts`; these types keep edits safe.
 */

/** A full tonal scale, light (50) to dark (950). Values are hex colors. */
export type ColorScale = Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950, string>;

/** Semantic feedback color: strong foreground + soft background. */
export interface FeedbackColor {
  /** Text/icon color on light backgrounds (must meet WCAG AA on `soft` and white). */
  strong: string;
  /** Subtle background tint. */
  soft: string;
}

export interface FontDefinition {
  /** CSS font-family name exactly as registered by the font package. */
  family: string;
  /** Fallback stack used while loading or if the font is unavailable. */
  fallback: readonly string[];
}

export interface BrandConfig {
  name: {
    /** Official brand name (Arabic) — used everywhere in the UI. */
    primary: string;
    /** Latin transliteration for technical contexts (domains, e-mail sender names). */
    latin: string;
  };
  tagline: string;
  description: string;
  colors: {
    primary: ColorScale;
    accent: ColorScale;
    neutral: ColorScale;
    success: FeedbackColor;
    warning: FeedbackColor;
    danger: FeedbackColor;
    info: FeedbackColor;
    /** Page background and elevated surfaces. */
    background: string;
    surface: string;
  };
  typography: {
    display: FontDefinition;
    body: FontDefinition;
  };
  /** Corner radii in rem. */
  radii: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
    "2xl": string;
  };
  logo: {
    /** Colors of the logo mark, referenced by scale keys to stay in sync with the palette. */
    background: string;
    stroke: string;
    ball: string;
  };
}
