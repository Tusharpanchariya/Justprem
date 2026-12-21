import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { BunnyStreamApiError, getBunnyConfig, getVideoDetails } from "@/lib/video/bunnyStreamService";
import { syncPrimaryLessonVideoPointer } from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

const schema = z.object({ videoId: z.string().trim().uuid() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid Bunny video GUID." }, { status: 400 });
  const cfg = getBunnyConfig();
  if (!cfg.configured) return NextResponse.json({ error: "Configure the Bunny library ID and API key on the server first." }, { status: 503 });

  const { data: row, error: readError } = await admin.from("course_videos").select("id, lesson_id").eq("id", id).maybeSingle();
  if (readError) return NextResponse.json({ error: "Could not read the video record." }, { status: 500 });
  if (!row) return NextResponse.json({ error: "Video record not found." }, { status: 404 });

  try {
    const video = await getVideoDetails(parsed.data.videoId, cfg.libraryId);
    if (video.guid.toLowerCase() !== parsed.data.videoId.toLowerCase() || String(video.videoLibraryId) !== cfg.libraryId) {
      return NextResponse.json({ error: "The video does not match the configured library." }, { status: 400 });
    }
    if (video.processingStatus !== "ready") {
      return NextResponse.json({ error: "Wait for Bunny to finish encoding this video before linking it." }, { status: 409 });
    }
    const { error } = await admin.from("course_videos").update({
      bunny_library_id: cfg.libraryId,
      bunny_video_id: video.guid,
      processing_status: "ready",
      upload_status: "completed",
      encode_progress: video.encodeProgress,
      video_duration_seconds: video.length || null,
      video_size_bytes: video.storageSize || null,
      thumbnail_url: video.thumbnailUrl,
      playback_url: video.playbackUrl,
      error_message: null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) return NextResponse.json({ error: error.code === "23505" ? "This Bunny video is already linked to another record." : "Could not save the video link." }, { status: error.code === "23505" ? 409 : 500 });
    await syncPrimaryLessonVideoPointer(admin, row.lesson_id);
    return NextResponse.json({ linked: true });
  } catch (error) {
    if (error instanceof BunnyStreamApiError) {
      const message = error.status === 401 || error.status === 403
        ? "Bunny rejected the API key. Use the API key for the configured video library."
        : error.status === 404 ? "Video not found in the configured Bunny library." : "Could not verify the video with Bunny Stream.";
      return NextResponse.json({ error: message }, { status: error.status === 404 ? 404 : 503 });
    }
    return NextResponse.json({ error: "Could not link the video." }, { status: 500 });
  }
}
