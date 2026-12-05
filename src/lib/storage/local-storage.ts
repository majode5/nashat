import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { StorageAdapter, StorageBucket } from "./types";
import { STORAGE_BUCKETS } from "./types";

/** Stored paths of the local adapter start with this prefix. */
export const LOCAL_MEDIA_PREFIX = "local/";

/** Only paths the app itself generates: bucket/<uuid>/<uuid>.webp */
const SAFE_PATH = /^[a-z-]+\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;

export function localUploadsRoot(): string {
  // Runtime data, not part of the build: excluded from output file tracing.
  return resolve(
    /*turbopackIgnore: true*/ process.env.LOCAL_UPLOADS_DIR || join(process.cwd(), ".data", "uploads"),
  );
}

/** Maps a relative media path to a file inside the uploads root, or null if unsafe. */
export function localFilePath(relativePath: string, root = localUploadsRoot()): string | null {
  if (!SAFE_PATH.test(relativePath)) return null;
  const bucket = relativePath.split("/")[0] as StorageBucket;
  if (!STORAGE_BUCKETS.includes(bucket)) return null;
  const full = resolve(root, relativePath);
  return full.startsWith(root + sep) ? full : null;
}

/**
 * Development storage: files are written under .data/uploads (git-ignored)
 * and served by the /media/[...path] route. Not for serverless production,
 * whose filesystem is temporary.
 */
export function createLocalStorage(root = localUploadsRoot()): StorageAdapter {
  return {
    kind: "local",
    async put(bucket, objectPath, bytes) {
      const relative = `${bucket}/${objectPath}`;
      const file = localFilePath(relative, root);
      if (!file) throw new Error(`Unsafe storage path: ${relative}`);
      await mkdir(/*turbopackIgnore: true*/ dirname(file), { recursive: true });
      await writeFile(/*turbopackIgnore: true*/ file, bytes);
      return LOCAL_MEDIA_PREFIX + relative;
    },
    async remove(storedPath) {
      if (!storedPath.startsWith(LOCAL_MEDIA_PREFIX)) return;
      const file = localFilePath(storedPath.slice(LOCAL_MEDIA_PREFIX.length), root);
      if (file) await rm(/*turbopackIgnore: true*/ file, { force: true });
    },
  };
}

/** Reads a locally stored file for the /media route (null when missing or unsafe). */
export async function readLocalMedia(relativePath: string): Promise<Buffer | null> {
  const file = localFilePath(relativePath);
  if (!file) return null;
  try {
    return await readFile(/*turbopackIgnore: true*/ file);
  } catch {
    return null;
  }
}
