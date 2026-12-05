/**
 * Font loading. Fonts are self-hosted from npm packages (no runtime request to
 * third-party font CDNs — better privacy and offline builds). Browsers only
 * download the subsets needed thanks to `unicode-range`.
 *
 * If you change fonts here, update `typography` in src/config/brand/brand.config.ts.
 */
import "@fontsource-variable/readex-pro/index.css"; // display: "Readex Pro Variable"
import "@fontsource/ibm-plex-sans-arabic/400.css"; // body: "IBM Plex Sans Arabic"
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
