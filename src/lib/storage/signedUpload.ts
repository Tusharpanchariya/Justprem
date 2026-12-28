import type { SupabaseClient } from "@supabase/supabase-js";

/** An address the browser can send one file to. The path is always chosen here, never by the browser. */
export async function signedUpload(admin: SupabaseClient, bucket: string, path: string) {
  const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(path);
  if (error) console.error("No upload address:", bucket, error.message);
  return error ? null : { uploadUrl: data.signedUrl, path };
}

/** The size and type of a file that has arrived, or null. */
export async function uploadedFile(admin: SupabaseClient, bucket: string, path: string) {
  const { data, error } = await admin.storage.from(bucket).info(path);
  return error || !data ? null : { size: data.size ?? 0, type: data.contentType ?? "" };
}
