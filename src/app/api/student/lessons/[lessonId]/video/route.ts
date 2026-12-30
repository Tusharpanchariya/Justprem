import { getStudentLessonLink } from "@/lib/lessonVideo";

/** Redirects to the lesson's private file. */
export async function GET(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  const result = await getStudentLessonLink(request, (await context.params).lessonId, new URL(request.url).searchParams.get("lang"));
  if (result instanceof Response) return result;
  return new Response(null, { status: 302, headers: { "Cache-Control": "no-store", Location: result.link } });
}
