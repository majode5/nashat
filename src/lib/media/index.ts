import { getPublicEnv } from "@/config/env";

/**
 * Turns a stored media path into a URL the browser can load.
 *
 * Stored paths are `<bucket>/<object path>` in Supabase Storage (public
 * buckets). Paths starting with `local/` were uploaded to the development
 * storage and are served by /media. Paths starting with `demo/` are fictional
 * demonstration assets bundled under /public/demo. Absolute http(s) URLs pass
 * through.
 */
export function resolveMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith("demo/")) return `/${path}`;
  if (path.startsWith("local/")) return `/media/${path.slice("local/".length)}`;

  const supabaseUrl = getPublicEnv().NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${encoded}`;
}

/** SVG, demo and locally uploaded (already resized WebP) images are served as-is. */
export function isUnoptimizedImage(url: string): boolean {
  return url.endsWith(".svg") || url.startsWith("/demo/") || url.startsWith("/media/");
}
