/** Public buckets used by the platform (Supabase Storage bucket names). */
export const STORAGE_BUCKETS = ["course-images", "avatars"] as const;
export type StorageBucket = (typeof STORAGE_BUCKETS)[number];

/**
 * Where uploaded files live. Stored paths are opaque strings saved in the
 * database (e.g. courses.cover_image_path) and turned into URLs by
 * resolveMediaUrl (src/lib/media).
 */
export interface StorageAdapter {
  readonly kind: "local" | "supabase";
  /** Saves `bytes` under `bucket/objectPath` and returns the stored path. */
  put(bucket: StorageBucket, objectPath: string, bytes: Buffer, contentType: string): Promise<string>;
  /** Deletes a stored path written by this adapter. Missing files are ignored. */
  remove(storedPath: string): Promise<void>;
}
