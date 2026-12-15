import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { buildLessonPlayerViewModel } from "@/lib/student/viewModels";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const updateProgressSchema = z.object({
  courseId: z.string().trim().min(2).max(100).default("recorded-bhakti-foundation"),
  status: z.enum(["not_started", "in_progress", "completed"]).optional(),
  lastPositionSeconds: z.number().int().min(0).max(86_400).optional(),
  watchSeconds: z.number().int().min(0).max(86_400).optional(),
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
  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: "Enroll in the 108 Harmonium Course to access this lesson.", code: "ENROLLMENT_REQUIRED" },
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
  const body = await request.json();
  const parsed = updateProgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid progress payload." }, { status: 400 });
  }

  const { courseId, status, lastPositionSeconds, watchSeconds } = parsed.data;
  if (!ctx.isEnrolledInCourse(courseId)) {
    return NextResponse.json({ error: "Course enrollment required." }, { status: 403 });
  }

  if (ctx.userId === LOCAL_TEST_USER_ID) {
    return jsonWithDeviceCookie(ctx, {
      success: true,
      mode: "local_preview",
      progress: {
        lesson_id: lessonId,
        status: status || "in_progress",
        last_position_seconds: lastPositionSeconds ?? 0,
        watch_seconds: watchSeconds ?? 0,
      },
    });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  const { data: existing } = await admin
    .from("lesson_progress")
    .select("status, watch_seconds, last_position_seconds, completed_at")
    .eq("user_id", ctx.userId)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  const resolvedStatus =
    status === "completed" || existing?.status === "completed"
      ? status ?? "completed"
      : status ?? "in_progress";

  const payload = {
    user_id: ctx.userId,
    course_id: courseId,
    lesson_id: lessonId,
    status: resolvedStatus,
    last_position_seconds: lastPositionSeconds ?? existing?.last_position_seconds ?? 0,
    watch_seconds: Math.max(watchSeconds ?? 0, existing?.watch_seconds ?? 0),
    last_accessed_at: new Date().toISOString(),
    completed_at:
      resolvedStatus === "completed"
        ? existing?.completed_at ?? new Date().toISOString()
        : null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await admin
    .from("lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_id" })
    .select()
    .maybeSingle();

  if (error) {
    console.error("Update lesson progress error:", error);
    return NextResponse.json({ error: "Unable to save lesson progress." }, { status: 500 });
  }

  return jsonWithDeviceCookie(ctx, { success: true, progress: data });
}
