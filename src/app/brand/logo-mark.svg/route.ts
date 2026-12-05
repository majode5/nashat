import { renderLogoMarkSvg } from "@/config/brand";

/**
 * Serves the logo mark (favicon, e-mails, external embeds) generated from the
 * brand configuration, so it always matches the in-app <LogoMark>.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(renderLogoMarkSvg(), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
