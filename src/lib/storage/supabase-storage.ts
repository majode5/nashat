import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StorageAdapter } from "./types";
import { STORAGE_BUCKETS } from "./types";

/**
 * Supabase Storage, acting AS THE SIGNED-IN USER: the storage policies in
 * database/supabase/storage-policies.sql let users write only inside their
 * own folder (<bucket>/<user id>/...). Stored paths are "<bucket>/<object>".
 */
export function createSupabaseStorage(): StorageAdapter {
  return {
    kind: "supabase",
    async put(bucket, objectPath, bytes, contentType) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.storage
        .from(bucket)
        .upload(objectPath, bytes, { contentType, upsert: false, cacheControl: "31536000" });
      if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
      return `${bucket}/${objectPath}`;
    },
    async remove(storedPath) {
      const [bucket, ...rest] = storedPath.split("/");
      if (!STORAGE_BUCKETS.includes(bucket as (typeof STORAGE_BUCKETS)[number]) || rest.length === 0) return;
      const supabase = await createSupabaseServerClient();
      await supabase.storage.from(bucket!).remove([rest.join("/")]);
    },
  };
}
