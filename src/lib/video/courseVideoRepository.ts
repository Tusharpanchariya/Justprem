import { COURSE_CATALOG_TAG } from "@/lib/cacheTags";
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getVideoStatus } from "@/lib/video/bunnyStreamService";

export const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".mov", ".m4v", ".webm", ".mkv"] as const;
export const ALLOWED_VIDEO_MIME_PREFIXES = ["video/"] as const;

export function isAllowedVideoFile(fileName: string, mimeType?: string): { valid: true } | { valid: false; error: string } {
  const lowerName = fileName.trim().toLowerCase();
  const hasAllowedExt = ALLOWED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    return {
      valid: false,
      error: `Unsupported video extension. Allowed formats: ${ALLOWED_VIDEO_EXTENSIONS.join(", ")}.`,
    };
  }
  if (mimeType && !ALLOWED_VIDEO_MIME_PREFIXES.some((p) => mimeType.toLowerCase().startsWith(p))) {
    return { valid: false, error: `Unsupported MIME type (${mimeType}). Please select a valid video file.` };
  }
  return { valid: true };
}

export async function syncPrimaryLessonVideoPointer(admin: SupabaseClient, lessonId: string) {
  const { data: candidates } = await admin
    .from("course_videos")
    .select("bunny_library_id, bunny_video_id, video_duration_seconds")
    .eq("lesson_id", lessonId)
    .eq("is_published", true)
    .eq("processing_status", "ready")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(1);

  const primary = candidates?.[0] ?? null;

  if (primary) {
    const patch: Record<string, unknown> = {
      bunny_library_id: primary.bunny_library_id,
      bunny_video_id: primary.bunny_video_id,
      updated_at: new Date().toISOString(),
    };
    if (primary.video_duration_seconds && primary.video_duration_seconds > 0) {
      patch.duration_seconds = primary.video_duration_seconds;
    }
    await admin.from("lessons").update(patch).eq("id", lessonId);
  } else {
    await admin
      .from("lessons")
      .update({
        bunny_library_id: null,
        bunny_video_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", lessonId);
  }

  revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
}

export async function syncCourseVideoFromBunny(
  admin: SupabaseClient,
  row: {
    id: string;
    lesson_id: string;
    bunny_library_id: string;
    bunny_video_id: string;
    processing_status: string;
    upload_status: string;
  },
) {
  const statusInfo = await getVideoStatus(row.bunny_video_id, row.bunny_library_id);

  let nextProcessingStatus = statusInfo.processingStatus;
  let nextUploadStatus = row.upload_status;

  // Before any bytes reach Bunny, Bunny reports status=0 (Queued); keep 'uploading' or 'uploaded' truthful until processing/ready
  if (statusInfo.bunnyStatus === 0 && (row.upload_status === "pending" || row.upload_status === "uploading")) {
    nextProcessingStatus = row.upload_status === "uploading" ? "uploading" : "pending";
  } else if (statusInfo.bunnyStatus >= 1 && statusInfo.bunnyStatus !== 5) {
    nextUploadStatus = "completed";
  }

  const updatePatch: Record<string, unknown> = {
    processing_status: nextProcessingStatus,
    upload_status: nextUploadStatus,
    encode_progress: statusInfo.encodeProgress,
    video_duration_seconds: statusInfo.durationSeconds > 0 ? statusInfo.durationSeconds : undefined,
    video_size_bytes: statusInfo.storageSizeBytes > 0 ? statusInfo.storageSizeBytes : undefined,
    thumbnail_url: statusInfo.thumbnailUrl,
    playback_url: statusInfo.playbackUrl,
    error_message: nextProcessingStatus === "failed" ? "Bunny encoding failed." : null,
  };

  // Strip undefined properties
  for (const k of Object.keys(updatePatch)) {
    if (updatePatch[k] === undefined) delete updatePatch[k];
  }

  const { data: updated, error } = await admin
    .from("course_videos")
    .update(updatePatch)
    .eq("id", row.id)
    .select("*")
    .maybeSingle();

  if (!error && updated && updated.is_published && updated.processing_status === "ready") {
    await syncPrimaryLessonVideoPointer(admin, row.lesson_id);
  }

  return updated;
}
