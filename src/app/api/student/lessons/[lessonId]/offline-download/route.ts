import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getOfflineProfileScope, createOfflineMp4Url } from "@/lib/video/bunnyCdnToken";

export const runtime = "nodejs";

const requestSchema = z.object({
  courseId: z.string().trim().min(2).max(100),
  videoRecordId: z.string().uuid(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid download request." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid download request." }, { status: 400 });
  }

  const { lessonId } = await context.params;
  const { courseId, videoRecordId } = parsed.data;
  if (!ctx.isEnrolledInCourse(courseId)) {
    return NextResponse.json(
      { error: "An active course enrollment is required for offline downloads.", code: "ENROLLMENT_REQUIRED" },
      { status: 403 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Course video service is unavailable." }, { status: 503 });
  }

  const { data: lesson } = await admin
    .from("lessons")
    .select("id")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .eq("is_published", true)
    .maybeSingle();
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found or not published." }, { status: 404 });
  }

  const { data: video, error } = await admin
    .from("course_videos")
    .select("id, course_id, lesson_id, video_title, bunny_video_id, processing_status, is_published")
    .eq("id", videoRecordId)
    .eq("course_id", courseId)
    .eq("lesson_id", lessonId)
    .eq("is_published", true)
    .eq("processing_status", "ready")
    .maybeSingle();

  if (error) {
    console.error("Offline lesson authorization lookup failed:", error.message);
    return NextResponse.json({ error: "Unable to prepare this lesson download." }, { status: 500 });
  }
  if (!video?.bunny_video_id) {
    return NextResponse.json(
      { error: "This lesson video is not ready for offline download.", code: "VIDEO_NOT_READY" },
      { status: 404 },
    );
  }

  const url = createOfflineMp4Url(video.bunny_video_id);
  if (!url) {
    return NextResponse.json(
      {
        error: "Offline video downloads are not configured. Add the Bunny Pull Zone token-auth key and CDN hostname to the server environment.",
        code: "OFFLINE_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  const response = jsonWithDeviceCookie(ctx, {
    url,
    profileScope: getOfflineProfileScope(ctx.userId),
    videoRecordId: video.id,
    lessonId,
    courseId,
    title: video.video_title,
    quality: "360p",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
