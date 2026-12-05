import type { BrandConfig } from "./brand.types";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  نشاط — BRAND CONFIGURATION (single source of truth)
 * ─────────────────────────────────────────────────────────────────────────────
 *  Edit this file to rebrand the platform: name, palette, typography, radii and
 *  logo colors. Tailwind utilities (bg-primary-700, text-ink, …), the logo
 *  component, the favicon route and page metadata all derive from these values.
 *
 *  Palette rationale
 *  • primary (teal-green): trust, calm, family — readable and professional.
 *  • accent (warm coral): energy and play, used sparingly (the logo "ball",
 *    highlights, promotional badges).
 *  • neutral (teal-tinted slate): text and surfaces that harmonize with primary.
 *
 *  Accessibility: the unit test `brand.test.ts` enforces WCAG AA contrast for
 *  the color pairs used by buttons and body text. Keep it green when editing.
 *
 *  Fonts: changing `typography` also requires changing the font package
 *  imports in `src/app/layout.tsx` (see docs/DEVELOPMENT.md#branding).
 */
export const brandConfig = {
  name: {
    primary: "نشاط",
    latin: "Nashat",
  },
  tagline: "كل دورات وأنشطة أطفالكم، بمكان واحد",
  description:
    "نشاط تجمع دورات وأنشطة الأطفال في بلدك بمكان واحد: قارنوا الأسعار والمواعيد والتقييمات، وسجّلوا أولادكم بسهولة.",
  colors: {
    primary: {
      50: "#effcf8",
      100: "#d6f6ec",
      200: "#aeeddb",
      300: "#79dec5",
      400: "#41c6a9",
      500: "#1ea98f",
      600: "#128a75",
      700: "#106f60",
      800: "#11594e",
      900: "#124a42",
      950: "#052b27",
    },
    accent: {
      50: "#fff4f1",
      100: "#ffe5de",
      200: "#ffcfc2",
      300: "#ffac97",
      400: "#ff7d5e",
      500: "#f85c3a",
      600: "#e3401d",
      700: "#bf3314",
      800: "#9d2d16",
      900: "#822a18",
      950: "#471208",
    },
    neutral: {
      50: "#f7f9f9",
      100: "#eef2f2",
      200: "#dde4e4",
      300: "#c2cdcd",
      400: "#93a3a3",
      500: "#687a7a",
      600: "#4e5f60",
      700: "#3d4b4c",
      800: "#2a3536",
      900: "#1b2425",
      950: "#0f1718",
    },
    success: { strong: "#15703d", soft: "#e8f6ee" },
    warning: { strong: "#9a4a06", soft: "#fdf3e1" },
    danger: { strong: "#b42318", soft: "#fdecea" },
    info: { strong: "#1d4fb8", soft: "#e9f0fd" },
    background: "#fbfcfc",
    surface: "#ffffff",
  },
  typography: {
    display: {
      family: "Readex Pro Variable",
      fallback: ["IBM Plex Sans Arabic", "Tahoma", "system-ui", "sans-serif"],
    },
    body: {
      family: "IBM Plex Sans Arabic",
      fallback: ["Tahoma", "Segoe UI", "system-ui", "sans-serif"],
    },
  },
  radii: {
    sm: "0.375rem",
    md: "0.625rem",
    lg: "0.875rem",
    xl: "1.25rem",
    "2xl": "1.75rem",
  },
  logo: {
    background: "#106f60", // primary.700
    stroke: "#ffffff",
    ball: "#ff7d5e", // accent.400
  },
} as const satisfies BrandConfig;

export type Brand = typeof brandConfig;
