import { getPublicEnv } from "@/config/env";

/**
 * Turns a stored media path into a URL the browser can load.
 *
 * Stored paths are `<bucket>/<object path>` in Supabase Storage (public
 * buckets, Stage 4). Paths starting with `demo/` are fictional demonstration
 * assets bundled under /public/demo. Absolute http(s) URLs pass through.
 */
export function resolveMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith("demo/")) return `/${path}`;

  const supabaseUrl = getPublicEnv().NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${encoded}`;
}

/** SVG and local demo assets are served as-is (no image optimization needed). */
export function isUnoptimizedImage(url: string): boolean {
  return url.endsWith(".svg") || url.startsWith("/demo/");
}
