import { retryLessonEmails } from "@/lib/academy/lessonOutbox";
import { remindOfLessons } from "@/lib/academy/liveLessons";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

/** The clock of the database knocks here every 10 minutes: see supabase_learning_studio_clock.sql. */
export async function GET(request: Request) {
  const secret = process.env.LESSONS_CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  if (!LIVE_LESSONS_ENABLED) return new Response(null, { status: 404 });
  const db = createSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  let failed = false;
  const run = (work: Promise<number>) => work.catch((error) => ((failed = true), console.error("Lesson clock:", error), 0));
  const soon = await run(remindOfLessons(db, "soon"));
  const tomorrow = await run(remindOfLessons(db, "tomorrow"));
  const again = await run(retryLessonEmails(db));
  return Response.json({ soon, tomorrow, again }, { status: failed ? 500 : 200 });
}
