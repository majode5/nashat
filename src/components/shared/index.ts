/**
 * Shared, brand-aware components used across features (logo, price display).
 * Like ui/, they hold no business logic; unlike ui/, they may know the domain
 * vocabulary (prices in agorot, brand identity).
 */
export { Logo, LogoMark } from "./logo";
export { FormAlert } from "./form-alert";
export { PriceTag, type PriceTagProps } from "./price-tag";
