import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getPlaybackDetails } from "@/lib/student/bunnyStream";

export const runtime = "nodejs";

/**
 * Legacy course-video route retired from local filesystem streaming.
 * All course videos are hosted on and delivered via Bunny Stream.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lessonId = (url.searchParams.get("lessonId") || "1.1").trim();

  if (lessonId !== "1.1") {
    return NextResponse.json(
      { error: "Use /api/student/lessons/[lessonId]/playback for enrolled lesson streaming." },
      { status: 410 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Video service unavailable." }, { status: 503 });
  }

  const { data: video } = await admin
    .from("course_videos")
    .select("bunny_library_id, bunny_video_id, thumbnail_url")
    .eq("course_id", "recorded-bhakti-foundation")
    .eq("lesson_id", "1.1")
    .eq("is_published", true)
    .eq("processing_status", "ready")
    .order("display_order", { ascending: true })
    .limit(1)
    .maybeSingle();

  const playback = getPlaybackDetails({
    bunnyLibraryId: video?.bunny_library_id ?? null,
    bunnyVideoId: video?.bunny_video_id ?? null,
    thumbnailUrl: video?.thumbnail_url ?? null,
  });

  if (!playback.embedUrl) {
    return NextResponse.json(
      { error: "Preview video moved to Bunny Stream." },
      { status: 410 },
    );
  }

  return NextResponse.redirect(playback.embedUrl, { status: 307 });
}
