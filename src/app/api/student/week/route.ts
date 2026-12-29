import { NextResponse } from "next/server";
import { z } from "zod";
import { EXTRAS_BUCKET, localDay, plainWord, weekHasStarted, weekOf, wordStillWorks } from "@/lib/academy/week";
import { getCourseSettings } from "@/lib/academySettings";
import { LEVEL_1_ID as course_id } from "@/lib/coursePricing";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const offset = z.coerce.number().int().min(-840).max(720);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("practise"), offset }),
  z.object({ action: z.literal("word"), word: z.string().trim().min(1).max(100) }),
]);

async function week(request: Request) {
  const auth = await requireStudentApi(request, { requireCourseId: course_id });
  if (!auth.ok) return auth.response;
  const { ctx } = auth,
    db = createSupabaseAdminClient(),
    user_id = ctx.userId;
  const answer = (body: unknown, status = 200) => jsonWithDeviceCookie(ctx, body, status);
  if (!db || ctx.mode === "local_preview") return answer({ error: "Connect a student account to use this feature." }, 503);

  if (request.method === "GET") {
    const query = new URL(request.url).searchParams;
    const file = query.get("file");
    if (file) {
      if (!z.uuid().safeParse(file).success) return answer({ error: "This extra is not here." }, 404);
      const opened = await db.from("student_secret_opens").select("word_id").match({ user_id, word_id: file }).maybeSingle();
      const extra = opened.data && (await db.from("course_secret_words").select("file_path").match({ id: file, course_id }).maybeSingle()).data;
      const link = extra && (await db.storage.from(EXTRAS_BUCKET).createSignedUrl(extra.file_path, 3600)).data?.signedUrl;
      return link ? NextResponse.redirect(link) : answer({ error: "This extra is not here." }, 404);
    }
    const settings = await getCourseSettings(course_id);
    const zone = offset.safeParse(query.get("offset") ?? 0);
    const today = localDay(zone.success ? zone.data : 0);
    const days = weekOf(today);
    const [practised, award, certificate, words, opens] = await Promise.all([
      db.from("student_practice_days").select("day").match({ user_id, course_id }).gte("day", days[0]).lte("day", days[6]),
      db.from("student_loves").select("ref,created_at").match({ user_id, course_id, kind: "week" }).gte("created_at", days[0]),
      db.from("student_certificates").select("id").match({ user_id, course_id }).maybeSingle(),
      db.from("course_secret_words").select("id,title,note,last_day,is_open,file_name").match({ course_id }).order("created_at", { ascending: false }),
      db.from("student_secret_opens").select("word_id").match({ user_id }),
    ]);
    if (practised.error || award.error || certificate.error || words.error || opens.error) return answer({ error: "Could not load your week." }, 503);
    const mine = new Set(opens.data.map((row) => row.word_id));
    return answer({
      challenge:
        settings.weekOn && weekHasStarted(today) && !certificate.data
          ? { today, days, practised: practised.data.map((row) => row.day), goal: settings.weekDays, loves: settings.lovesPerWeek }
          : null,
      word: words.data.some((row) => row.is_open && !mine.has(row.id) && wordStillWorks(row.last_day)),
      extras: words.data.filter((row) => mine.has(row.id)).map(({ id, title, note, file_name }) => ({ id, title, note, fileName: file_name })),
    });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return answer({ error: "Please check the details." }, 400);

  if (parsed.data.action === "practise") {
    const p_day = localDay(parsed.data.offset);
    if (!weekHasStarted(p_day) || !(await getCourseSettings(course_id)).weekOn) return answer({ error: "There is no challenge this week." }, 403);
    const { error } = await db.rpc("mark_practice_day", { p_user_id: user_id, p_course_id: course_id, p_day });
    return error ? answer({ error: "Could not save your practice." }, 500) : answer({ ok: true });
  }

  if (!checkRateLimit("secret-word:" + user_id, 10, 600000).allowed) return answer({ error: "Please take a breath and try again in ten minutes." }, 429);
  const typed = plainWord(parsed.data.word);
  const { data: words, error } = await db.from("course_secret_words").select("id,word,title,last_day").match({ course_id, is_open: true });
  if (error) return answer({ error: "Please try again." }, 503);
  const found = words.filter((row) => plainWord(row.word) === typed && wordStillWorks(row.last_day));
  if (!typed || !found.length) return answer({ error: "This is not the word of this week. Listen once more, and try again." }, 404);
  const saved = await db.from("student_secret_opens").upsert(found.map((row) => ({ user_id, word_id: row.id })), { onConflict: "user_id,word_id", ignoreDuplicates: true });
  return saved.error ? answer({ error: "Please try again." }, 500) : answer({ ok: true });
}
export { week as GET, week as POST };
