import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getPlaybackDetails } from "@/lib/student/bunnyStream";

export const runtime = "nodejs";

/**
 * Returns short-lived Bunny playback details strictly for explicitly marked free-preview lessons (e.g. Lesson 1.1).
 * Never serves paid non-preview lessons.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  const { courseId } = await context.params;
  const url = new URL(request.url);
  const lessonId = (url.searchParams.get("lessonId") || "1.1").trim();

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  const { data: lesson } = await admin
    .from("lessons")
    .select("id, course_id, is_preview, bunny_library_id, bunny_video_id, preview_video_url")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!lesson || !lesson.is_preview) {
    return NextResponse.json({ error: "Preview not available for this lesson." }, { status: 403 });
  }

  const { data: readyVideos } = await admin
    .from("course_videos")
    .select("bunny_library_id, bunny_video_id, thumbnail_url")
    .eq("course_id", courseId)
    .eq("lesson_id", lessonId)
    .eq("is_published", true)
    .eq("processing_status", "ready")
    .order("display_order", { ascending: true })
    .limit(1);

  const primary = readyVideos?.[0] ?? null;
  const fallbackLocal =
    !primary && !lesson.bunny_video_id && lesson.id === "1.1" && process.env.NODE_ENV !== "production"
      ? "/api/student/media/course-video?lessonId=1.1"
      : lesson.preview_video_url;

  const playback = getPlaybackDetails({
    bunnyLibraryId: primary?.bunny_library_id ?? lesson.bunny_library_id,
    bunnyVideoId: primary?.bunny_video_id ?? lesson.bunny_video_id,
    thumbnailUrl: primary?.thumbnail_url ?? null,
    previewVideoUrl: fallbackLocal,
  });

  return NextResponse.json({ lessonId, playback });
}
