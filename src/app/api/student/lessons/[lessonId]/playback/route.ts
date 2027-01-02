import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { lessonPlayback } from "@/lib/student/bunnyStream";
import { lessonsOpenFor } from "@/lib/student/level2Lessons";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { authorizeAndTrackPlayback } from "@/lib/video/playbackSecurity";

export const runtime = "nodejs";

const playbackReqSchema = z.object({
  courseId: z.string().trim().min(2).max(100).default("recorded-bhakti-foundation"),
  action: z.enum(["authorize", "heartbeat", "takeover"]).default("authorize"),
});

/**
 * Lazy, server-authorized lesson playback issuer & active heartbeat monitor:
 * - Authenticates student & active device session
 * - Enforces course enrollment (or free preview lesson flag)
 * - Detects simultaneous playback across distinct devices & enforces takeover control
 * - Returns the address of the lesson's private file, which checks sign-in and enrolment again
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

  const { courseId, action } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  const { data: lesson } = await admin
    .from("lessons")
    .select("id, course_id, title, is_preview, duration_seconds")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const enrolled = lessonsOpenFor(ctx, courseId);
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

  return jsonWithDeviceCookie(ctx, {
    lessonId,
    courseId,
    videoRecordId: null,
    videoTitle: lesson.title,
    durationSeconds: lesson.duration_seconds ?? 0,
    lastPositionSeconds: savedPositionSeconds,
    playback: lessonPlayback(lessonId),
  });
}
