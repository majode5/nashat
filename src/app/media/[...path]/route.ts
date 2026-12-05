import { readLocalMedia } from "@/lib/storage/local-storage";

/**
 * Serves images uploaded to the LOCAL development storage (.data/uploads).
 * Only app-generated paths (bucket/<uuid>/<uuid>.webp) are accepted, so the
 * route can't be used to read other files. With Supabase Storage, images are
 * served by Supabase directly and this route finds nothing.
 */
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const bytes = await readLocalMedia(path.join("/"));
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
