import { getStudentLessonLink } from "@/lib/lessonVideo";
import { SAVED_PART_BYTES } from "@/lib/student/savedLessonFormat";

export const maxDuration = 60;

/**
 * For saving a lesson inside the student area. Without `part`: the private link and the file's size.
 * With `part`: that piece of the file, for when the video storage does not accept requests from this site's pages.
 */
export async function GET(request: Request, context: { params: Promise<{ lessonId: string }> }) {
  const result = await getStudentLessonLink(request, (await context.params).lessonId, { enrolledOnly: true });
  if (result instanceof Response) return result;

  const asked = new URL(request.url).searchParams.get("part");
  const part = Number(asked ?? 0);
  if (!Number.isInteger(part) || part < 0) return new Response("Unknown part", { status: 400 });

  const start = part * SAVED_PART_BYTES;
  const end = asked === null ? 0 : start + SAVED_PART_BYTES - 1;
  const file = await fetch(result.link, { headers: { Range: `bytes=${start}-${end}` }, cache: "no-store" });
  if (file.status !== 206) return new Response("The video could not be read", { status: 502 });

  const headers = { "Cache-Control": "no-store" };
  if (asked !== null) {
    return new Response(file.body, { headers: { ...headers, "Content-Type": "application/octet-stream" } });
  }
  await file.arrayBuffer(); // one byte; cancelling the body instead never finishes here
  return Response.json(
    {
      owner: result.userId,
      title: result.lesson.title,
      lessonNumber: result.lesson.lesson_number,
      link: result.link,
      bytes: Number(file.headers.get("content-range")?.split("/")[1]),
    },
    { headers },
  );
}
