import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getPlaybackDetails } from "@/lib/student/bunnyStream";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { authorizeAndTrackPlayback } from "@/lib/video/playbackSecurity";

export const runtime = "nodejs";

const playbackReqSchema = z.object({
  courseId: z.string().trim().min(2).max(100).default("recorded-bhakti-foundation"),
  videoId: z.string().uuid().optional(),
  action: z.enum(["authorize", "heartbeat", "takeover"]).default("authorize"),
});

/**
 * Lazy, server-authorized lesson playback issuer & active heartbeat monitor:
 * - Authenticates student & active device session
 * - Enforces course enrollment (or free preview lesson flag)
 * - Detects simultaneous playback across distinct devices & enforces takeover control
 * - Verifies video belongs to the requested course & lesson and is BOTH is_published=true AND processing_status='ready'
 * - Returns short-lived tokenized Bunny Stream embed URL (never raw API keys or permanent tokens)
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const { lessonId } = await context.params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = playbackReqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid playback request." }, { status: 400 });
  }

  const { courseId, videoId, action } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  const { data: lesson } = await admin
    .from("lessons")
    .select("id, course_id, title, is_preview, bunny_library_id, bunny_video_id, preview_video_url, duration_seconds")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const enrolled = ctx.isEnrolledInCourse(courseId);
  if (!enrolled && !lesson.is_preview) {
    return NextResponse.json(
      { error: "Course enrollment required to play this lesson.", code: "ENROLLMENT_REQUIRED" },
      { status: 403 },
    );
  }

  const securityCheck = await authorizeAndTrackPlayback({
    userId: ctx.userId,
    courseId,
    lessonId,
    deviceSessionId: ctx.deviceSessionId,
    request,
    forceTakeover: action === "takeover",
    isHeartbeat: action === "heartbeat",
  });

  if (!securityCheck.allowed) {
    return jsonWithDeviceCookie(
      ctx,
      {
        error: securityCheck.message,
        code: securityCheck.reason,
      },
      409,
    );
  }

  if (action === "heartbeat") {
    return jsonWithDeviceCookie(ctx, { ok: true, active: true });
  }

  let videoQuery = admin
    .from("course_videos")
    .select("*")
    .eq("course_id", courseId)
    .eq("lesson_id", lessonId)
    .eq("is_published", true)
    .eq("processing_status", "ready")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(1);

  if (videoId) {
    videoQuery = videoQuery.eq("id", videoId);
  }

  const { data: videoRows } = await videoQuery;
  const readyVideo = videoRows?.[0] ?? null;

  let savedPositionSeconds = 0;
  if (ctx.userId !== LOCAL_TEST_USER_ID) {
    const { data: prog } = await admin
      .from("lesson_progress")
      .select("last_position_seconds")
      .eq("user_id", ctx.userId)
      .eq("lesson_id", lessonId)
      .maybeSingle();
    savedPositionSeconds = prog?.last_position_seconds ?? 0;
  }

  if (videoId && !readyVideo) {
    return NextResponse.json(
      { error: "Requested video is either unavailable or not yet published/ready." },
      { status: 404 },
    );
  }

  const devFallbackUrl =
    !readyVideo && !lesson.bunny_video_id && lesson.id === "1.1" && process.env.NODE_ENV !== "production"
      ? "/api/student/media/course-video?lessonId=1.1"
      : lesson.preview_video_url;

  const playback = getPlaybackDetails({
    bunnyLibraryId: readyVideo?.bunny_library_id ?? lesson.bunny_library_id,
    bunnyVideoId: readyVideo?.bunny_video_id ?? lesson.bunny_video_id,
    thumbnailUrl: readyVideo?.thumbnail_url ?? null,
    previewVideoUrl: devFallbackUrl,
    startAtSeconds: savedPositionSeconds,
  });

  if (playback.mode === "unconfigured") {
    return NextResponse.json(
      {
        error: "Lesson video is currently unavailable or still processing.",
        code: "VIDEO_NOT_READY",
        playback,
      },
      { status: 404 },
    );
  }

  return jsonWithDeviceCookie(ctx, {
    lessonId,
    courseId,
    videoRecordId: readyVideo?.id ?? null,
    videoTitle: readyVideo?.video_title ?? lesson.title,
    durationSeconds: readyVideo?.video_duration_seconds ?? lesson.duration_seconds ?? 0,
    lastPositionSeconds: savedPositionSeconds,
    playback,
  });
}
