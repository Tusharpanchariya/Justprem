import { LEVEL_1_ID } from "@/lib/coursePricing";
import { getStudentLessonLink } from "@/lib/lessonVideo";
import { backToCourse, openedAsPage } from "@/lib/student/courseFile";

/** Redirects the course's player to the lesson's private file. */
export async function GET(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await context.params;
  if (openedAsPage(request)) return backToCourse(`/student/courses/${LEVEL_1_ID}/lessons/${encodeURIComponent(lessonId)}`);
  const result = await getStudentLessonLink(request, lessonId);
  if (result instanceof Response) return result;
  return new Response(null, { status: 302, headers: { "Cache-Control": "no-store", Location: result.link } });
}
