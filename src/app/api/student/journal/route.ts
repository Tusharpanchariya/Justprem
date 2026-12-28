import { after } from "next/server";
import { z } from "zod";
import { requireStudentApi, jsonWithDeviceCookie } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LEVEL_1_ID as course } from "@/lib/coursePricing";
import { lessons } from "@/lib/academy/path";
import { studentPeople } from "@/lib/student/studentPeople";
import { academyMail, firstNameOf } from "@/lib/academyMail";
import { TEAM_EMAIL } from "@/lib/teamEmail";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { checkRateLimit } from "@/lib/security/rateLimit";

const context = { lesson: z.string().nullable(), seconds: z.number().int().min(0).max(86400).nullable() };
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    id: z.uuid(),
    version: z.string().optional(),
    body: z.string().trim().min(1).max(20000),
    ...context,
  }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({
    action: z.literal("post"),
    kind: z.enum(["love", "idea", "confused", "module"]),
    body: z.string().trim().max(4000),
    private: z.boolean(),
    ...context,
  }),
]);
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth,
    db = createSupabaseAdminClient(),
    enrolled = ctx.isEnrolledInCourse(course);
  const empty = { name: ctx.profile.fullName, enrolled, notes: [], questions: [], hearts: {} };
  if (ctx.mode === "local_preview") return jsonWithDeviceCookie(ctx, empty);
  if (!db) return jsonWithDeviceCookie(ctx, { error: "Notebook unavailable." }, 503);
  const [notes, posts] = await Promise.all([
    db
      .from("student_notes")
      .select("id,lesson_id,body,video_seconds,updated_at")
      .eq("user_id", ctx.userId)
      .order("updated_at", { ascending: false }),
    enrolled
      ? db
          .from("lesson_posts")
          .select("id,lesson_id,body,video_seconds,user_id,teacher_only,answer,is_pinned,kind")
          .eq("course_id", course)
          .eq("is_hidden", false)
          .in("kind", ["confused", "love"])
          .or("teacher_only.eq.false,user_id.eq." + ctx.userId)
          .order("created_at", { ascending: false })
      : { data: [], error: null },
  ]);
  if (notes.error || posts.error) return jsonWithDeviceCookie(ctx, { error: "Could not load your journal." }, 500);
  const hearts: Record<string, number> = {};
  const rows = (posts.data ?? []).filter((p) => {
    if (p.kind === "love" && p.lesson_id) hearts[p.lesson_id] = (hearts[p.lesson_id] ?? 0) + 1;
    return p.kind === "confused" && (!p.teacher_only || p.user_id === ctx.userId);
  });
  const people = await studentPeople(
    db,
    rows.map((p) => p.user_id),
  );
  return jsonWithDeviceCookie(ctx, {
    ...empty,
    notes: notes.data,
    hearts,
    questions: rows.map(({ user_id, ...p }) => ({
      ...p,
      mine: user_id === ctx.userId,
      name: firstNameOf(people.get(user_id)?.name?.includes("@") ? "Student" : people.get(user_id)?.name || "Student"),
    })),
  });
}
export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth,
    db = createSupabaseAdminClient();
  const fail = (error: string, status = 400) => jsonWithDeviceCookie(ctx, { error }, status);
  if (!db || ctx.mode === "local_preview") return fail("Sign in with a connected student account to save.", 503);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Please check your text and try again.");
  const a = parsed.data,
    user_id = ctx.userId;
  if (a.action === "delete") {
    const result = await db.from("student_notes").delete().eq("user_id", user_id).eq("id", a.id);
    return result.error ? fail("Could not delete.", 500) : jsonWithDeviceCookie(ctx, { ok: true });
  }
  const l = lessons.find((l) => l.id === a.lesson);
  if (a.lesson && !l) return fail("Unknown lesson.");
  const fields = {
    user_id,
    lesson_id: l?.id ?? null,
    module_id: l?.moduleId ?? null,
    video_seconds: l ? a.seconds : null,
    body: a.body,
  };
  if (a.action === "save") {
    const values = { ...fields, course_id: l ? course : null, updated_at: new Date().toISOString() };
    const query = a.version
      ? db.from("student_notes").update(values).eq("user_id", user_id).eq("id", a.id).eq("updated_at", a.version)
      : db.from("student_notes").insert({ ...values, id: a.id });
    const result = await query.select("updated_at").single();
    return result.error
      ? fail("Could not save. Copy your text before refreshing to check for another edit.", 409)
      : jsonWithDeviceCookie(ctx, result.data);
  }
  if (!ctx.isEnrolledInCourse(course)) return fail("Course access required.", 403);
  if ((!a.body && a.kind !== "love") || (!l && a.kind === "love")) return fail("Please add a message.");
  if (!checkRateLimit("post:" + user_id, 30, 3600000).allowed) return fail("Please try later.", 429);
  const { error } = await db.from("lesson_posts").insert({
    ...fields,
    course_id: course,
    kind: a.kind,
    teacher_only: a.kind === "confused" ? a.private : a.kind !== "love",
  });
  if (error) return fail(error.code === "23505" ? "You already sent a heart." : "Message could not be sent.");
  if (a.kind === "confused")
    after(async () => {
      const mail = await sendTransactionalEmails([
        academyMail({
          to: TEAM_EMAIL,
          replyTo: ctx.profile.email,
          subject: "New course question",
          heading: l?.label ?? "Ask & Share",
          paragraphs: [ctx.profile.fullName, a.body],
          button: { label: "Answer question", url: siteUrl() + "/admin/ask" },
        }),
      ]);
      if (!mail.ok) console.error("Question notification failed", mail.errors);
    });
  return jsonWithDeviceCookie(ctx, { ok: true });
}
