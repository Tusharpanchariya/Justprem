import { NextResponse } from "next/server";
import { z } from "zod";
import { LessonError, studentCalendar, studentLink } from "@/lib/academy/liveLessons";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.object({ lesson: z.uuid(), file: z.uuid().optional(), what: z.enum(["file", "recording", "calendar"]) });

/** The way to a homework file, a recording or the calendar file. Every click is checked: only the student of this lesson gets through. */
export async function GET(request: Request) {
  const none = () => new NextResponse("This is not there any more. Please go back to your lessons.", { status: 404 });
  if (!LIVE_LESSONS_ENABLED) return none();
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  const db = createSupabaseAdminClient();
  if (!parsed.success || !db) return none();
  const { lesson, file, what } = parsed.data;
  if (what === "file" && !file) return none();
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  try {
    if (what === "calendar") {
      const calendar = await studentCalendar(db, auth.ctx.userId, lesson);
      return calendar ? new NextResponse(new Uint8Array(calendar.content), { headers: { ...headers, "Content-Type": calendar.contentType, "Content-Disposition": `attachment; filename="${calendar.filename}"` } }) : none();
    }
    const url = await studentLink(db, auth.ctx.userId, lesson, what === "file" ? file : undefined);
    return url ? NextResponse.redirect(url, { status: 302, headers }) : none();
  } catch (error) {
    if (error instanceof LessonError) return none();
    console.error(error);
    return new NextResponse("This did not work. Please try again.", { status: 500 });
  }
}
