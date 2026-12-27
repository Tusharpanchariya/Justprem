import { redirectToLessonVideo } from "@/lib/lessonVideo";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { getCachedCourseCatalog } from "@/lib/student/studentRepository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const COURSE_ID = "recorded-bhakti-foundation";

/** The lesson's own file, for lessons that have no Bunny Stream video. */
export async function GET(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;

  const { lessonId } = await context.params;
  const lesson = (await getCachedCourseCatalog(COURSE_ID)).lessons.find((item) => item.id === lessonId);
  if (!lesson) return new Response("Lesson not found", { status: 404 });
  if (!lesson.is_preview && !auth.ctx.isEnrolledInCourse(COURSE_ID)) {
    return new Response("This lesson opens with the course", { status: 403 });
  }

  // "5.10" is stored as 05.10.mp4
  const file = lesson.lesson_number.split(".").map((part) => part.padStart(2, "0")).join(".");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getSession();
  return redirectToLessonVideo(file, data.session?.access_token);
}
