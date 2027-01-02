import { getCourseCurriculumData } from "@/lib/student/studentRepository";
import { addPlayed, firstMissingSecond, isPlayedToTheEnd, mergeRanges, playedSeconds, WAITING_TEXT, type PlayedRanges } from "@/lib/student/lessonOrder";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { buildLessonPlayerViewModel } from "@/lib/student/viewModels";
import { isLevel2Team, lessonsOpenFor } from "@/lib/student/level2Lessons";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const updateProgressSchema = z.object({
  courseId: z.string().trim().min(2).max(100).default("recorded-bhakti-foundation"),
  lastPositionSeconds: z.number().int().min(0).max(86_400).default(0),
  durationSeconds: z.number().int().min(0).max(86_400).default(0),
  played: z.array(z.tuple([z.number().int().min(0).max(86_400), z.number().int().min(0).max(86_401)])).max(300).default([]),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const { lessonId } = await context.params;
  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId") || "recorded-bhakti-foundation";

  const result = await buildLessonPlayerViewModel(ctx, courseId, lessonId);
  if (result.status === "not_found") {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }
  if (result.status === "waiting") {
    return NextResponse.json({ error: WAITING_TEXT, code: "LESSON_WAITING" }, { status: 403 });
  }
  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: "Enroll in the course to access this lesson.", code: "ENROLLMENT_REQUIRED" },
      { status: 403 },
    );
  }

  return jsonWithDeviceCookie(ctx, result.data, 200);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const { lessonId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateProgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid progress payload." }, { status: 400 });
  }

  const { courseId, lastPositionSeconds, durationSeconds, played } = parsed.data;
  if (!lessonsOpenFor(ctx, courseId)) {
    return NextResponse.json({ error: "Course enrollment required." }, { status: 403 });
  }

  if (ctx.userId === LOCAL_TEST_USER_ID) {
    const status = isPlayedToTheEnd(mergeRanges(played), 0, durationSeconds) ? "completed" : "in_progress";
    return jsonWithDeviceCookie(ctx, {
      success: true,
      mode: "local_preview",
      progress: { lesson_id: lessonId, status, last_position_seconds: lastPositionSeconds, watch_seconds: 0 },
      justFinished: status === "completed",
      nextOpen: status === "completed",
    });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  const [curriculum, { data: existing }] = await Promise.all([
    getCourseCurriculumData(courseId, ctx.userId, isLevel2Team(ctx, courseId)),
    admin
      .from("lesson_progress")
      .select("status, watch_seconds, completed_at, played_ranges, played_at")
      .eq("user_id", ctx.userId)
      .eq("lesson_id", lessonId)
      .maybeSingle(),
  ]);
  const lesson = curriculum.lessons.find((item) => item.id === lessonId);
  if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  // A progress row keeps a lesson open, so it may only be written for a lesson that is open already.
  if (!curriculum.openLessons.has(lessonId)) {
    return NextResponse.json({ error: WAITING_TEXT, code: "LESSON_WAITING" }, { status: 403 });
  }

  const now = new Date();
  // Without an earlier report there is nothing to measure from. The first ones may have been lost with the connection.
  const sinceLast = existing?.played_at ? (now.getTime() - Date.parse(existing.played_at)) / 1000 : Infinity;
  const ranges = addPlayed((existing?.played_ranges as PlayedRanges | null) ?? [], played, sinceLast);
  const wasFinished = existing?.status === "completed";
  const finished = wasFinished || isPlayedToTheEnd(ranges, lesson.duration_seconds, durationSeconds);

  const { data, error } = await admin
    .from("lesson_progress")
    .upsert(
      {
        user_id: ctx.userId,
        course_id: courseId,
        lesson_id: lessonId,
        status: finished ? "completed" : "in_progress",
        last_position_seconds: lastPositionSeconds,
        watch_seconds: Math.max(playedSeconds(ranges), existing?.watch_seconds ?? 0),
        played_ranges: ranges,
        played_at: now.toISOString(),
        last_accessed_at: now.toISOString(),
        completed_at: finished ? existing?.completed_at ?? now.toISOString() : null,
        updated_at: now.toISOString(),
      },
      { onConflict: "user_id,lesson_id" },
    )
    .select("lesson_id, status, last_position_seconds, watch_seconds")
    .maybeSingle();

  if (error) {
    console.error("Update lesson progress error:", error);
    return NextResponse.json({ error: "Unable to save lesson progress." }, { status: 500 });
  }

  const justFinished = finished && !wasFinished;
  const award = justFinished
    ? await admin.from("student_loves").select("loves").eq("user_id", ctx.userId)
        .eq("course_id", courseId).eq("kind", "lesson").eq("ref", lessonId).maybeSingle()
    : null;
  return jsonWithDeviceCookie(ctx, { success: true, progress: data, justFinished, nextOpen: finished && !curriculum.quizToDo.has(lessonId), missingFrom: finished ? null : firstMissingSecond(ranges, lesson.duration_seconds, durationSeconds), loves: award?.data?.loves });
}
