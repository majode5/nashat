import "server-only";
import { randomUUID } from "node:crypto";
import { getStorageProviderKind } from "@/config/env.server";
import { prepareImage } from "./image";
import { createLocalStorage } from "./local-storage";
import { createSupabaseStorage } from "./supabase-storage";
import type { StorageAdapter, StorageBucket } from "./types";

export type { StorageAdapter, StorageBucket } from "./types";
export { MAX_IMAGE_BYTES, detectImageType, prepareImage } from "./image";

const globalCache = globalThis as typeof globalThis & { __nashatStorage?: StorageAdapter };

/** The configured storage adapter (STORAGE_PROVIDER, see config/env.server.ts). */
export function getStorage(): StorageAdapter {
  globalCache.__nashatStorage ??=
    getStorageProviderKind() === "supabase" ? createSupabaseStorage() : createLocalStorage();
  return globalCache.__nashatStorage;
}

/**
 * Validates, cleans and stores an uploaded image in the owner's folder.
 * Returns the stored path to save in the database.
 */
export async function storeImage(file: File, bucket: StorageBucket, ownerId: string): Promise<string> {
  const image = await prepareImage(file);
  return getStorage().put(bucket, `${ownerId}/${randomUUID()}.webp`, image.bytes, image.contentType);
}

/** Best-effort removal of a replaced file; demo assets and foreign paths are left alone. */
export async function removeStoredFile(storedPath: string | null | undefined): Promise<void> {
  if (!storedPath || storedPath.startsWith("demo/")) return;
  try {
    await getStorage().remove(storedPath);
  } catch (error) {
    console.warn("Could not remove stored file", storedPath, error);
  }
}
