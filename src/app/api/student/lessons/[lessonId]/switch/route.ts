import { NextResponse } from "next/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { WAITING_TEXT } from "@/lib/student/lessonOrder";
import { buildLessonSwitchPayload } from "@/lib/student/viewModels";

export const runtime = "nodejs";

/**
 * Lightweight lesson-switch endpoint (~2 KB JSON vs ~60 KB full SSR page).
 * Reuses cached course catalog and preserves full auth, 2-device checks, and tokenized playback.
 */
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

  const result = await buildLessonSwitchPayload(ctx, courseId, lessonId);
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
