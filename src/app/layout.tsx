import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BrandStyles } from "@/components/layout";
import { brandConfig } from "@/config/brand";
import { defaultLocale, localeSettings } from "@/config/i18n";
import { getSiteConfig } from "@/config/site";
import "./fonts";
import "./globals.css";

const site = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  icons: { icon: { url: "/brand/logo-mark.svg", type: "image/svg+xml" } },
  openGraph: {
    type: "website",
    locale: "ar",
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
  },
};

export const viewport: Viewport = {
  themeColor: brandConfig.colors.primary[700],
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout: document language/direction, fonts and brand tokens.
 * Direction comes from the locale configuration so future LTR locales work
 * without touching components (they use logical CSS properties).
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  const { dir, htmlLang } = localeSettings[defaultLocale];
  return (
    <html lang={htmlLang} dir={dir}>
      <head>
        <BrandStyles />
      </head>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
