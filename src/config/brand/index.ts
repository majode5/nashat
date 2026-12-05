/**
 * Public API of the brand configuration module.
 * Import from "@/config/brand" — never from the individual files.
 */
export { brandConfig } from "./brand.config";
export type { Brand } from "./brand.config";
export type { BrandConfig, ColorScale, FeedbackColor, FontDefinition } from "./brand.types";
export { buildBrandCssVariables, buildBrandStylesheet } from "./brand-css";
export { logoGeometry, renderLogoMarkSvg } from "./logo";
export type { LogoMarkColors } from "./logo";
