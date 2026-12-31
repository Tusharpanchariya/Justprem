import { z } from "zod";
import { requireStudentApi, jsonWithDeviceCookie } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LEVEL_1_ID as course } from "@/lib/coursePricing";
import { completedModules } from "@/lib/academy/path";

import { giftBalance } from "@/lib/academy/gifts";
import { LEVEL_1_KIRTANS } from "@/data/kirtansLevel1";
import { signedUpload, uploadedFile } from "@/lib/storage/signedUpload";
import { checkRateLimit } from "@/lib/security/rateLimit";
const bucket = "student-kirtans";
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("close"), module: z.string().max(50), practised: z.literal(true) }),
  z.object({ action: z.literal("dismiss"), key: z.enum(["module2", "finish"]) }),
  z.object({
    action: z.literal("review"),
    rating: z.number().int().min(1).max(5),
    message: z.string().trim().min(10).max(2000),
    show_name: z.boolean(),
  }),
  z.object({ action: z.literal("upload") }),
  z.object({
    action: z.literal("send"),
    path: z.string().max(130),
    kirtan: z.string(),
    seconds: z.number().positive().max(300),
    words: z.string().max(2000),
    share: z.boolean(),
  }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({ action: z.literal("confirm"), name: z.string().trim().min(1).max(120) }),
]);
async function journey(request: Request) {
  const auth = await requireStudentApi(request, { requireCourseId: course });
  if (!auth.ok) return auth.response;
  const { ctx } = auth,
    db = createSupabaseAdminClient(),
    user_id = ctx.userId;
  const fail = (error: string, status = 400) => jsonWithDeviceCookie(ctx, { error }, status);
  if (!db || ctx.mode === "local_preview") return fail("Connect a student account to use this feature.", 503);
  const match = { user_id, course_id: course };
  const [progress, closed, review, submission, cert] = await Promise.all([
    db.from("lesson_progress").select("lesson_id,last_accessed_at").match(match).eq("status", "completed"),
    db.from("student_module_closings").select("module_id").match(match),
    db.from("reviews").select("id,rating,message,show_name").match(match).maybeSingle(),
    db
      .from("student_kirtans")
      .select("id,status,teacher_words,storage_path,created_at")
      .match(match)
      .order("created_at", { ascending: false }),
    db.from("student_certificates").select("student_name,name_confirmed_at").match(match).maybeSingle(),
  ]);
  if (progress.error || closed.error || review.error || submission.error || cert.error)
    return fail("Could not load your progress.", 503);
  const done = completedModules(new Set(progress.data.map((p) => p.lesson_id)));
  const completed = done.map((m) => m.id),
    practised = closed.data.map((c) => c.module_id);
  const ready = completed.length === 5 && completed.every((id) => practised.includes(id));
  const item = submission.data[0];
  if (request.method === "GET") {
    const [awards, prompts, gift] = await Promise.all([
      db.from("student_loves").select("loves").match(match),
      db.from("student_prompts").select("key").eq("user_id", user_id),
      giftBalance(db, user_id),
    ]);
    if (awards.error || prompts.error) return fail("Could not load your rewards.", 503);
    const url = item?.storage_path
      ? (await db.storage.from(bucket).createSignedUrl(item.storage_path, 600)).data?.signedUrl
      : null;
    const latest = Math.max(...progress.data.map((p) => Date.parse(p.last_accessed_at)));
    return jsonWithDeviceCookie(ctx, {
      kirtans: LEVEL_1_KIRTANS.map(({ id, title }) => ({ id, title })),
      name: ctx.profile.fullName,
      email: ctx.profile.email,
      completed,
      practised,
      ready,
      review: review.data,
      certificate: cert.data,
      olderRecordings: submission.data
        .slice(1)
        .filter((row) => row.storage_path)
        .map(({ id, created_at }) => ({ id, created_at })),
      submission: item ? { id: item.id, status: item.status, words: item.teacher_words, url } : null,
      loves: awards.data.reduce((sum, r) => sum + r.loves, 0),
      gift,

      returning: Number.isFinite(latest) && Date.now() - latest > 30 * 86400000,
      dismissed: prompts.data.map((p) => p.key),
    });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Please check the details.");
  const a = parsed.data;
  if (a.action === "upload" || a.action === "send") {
    if (!ready || item?.status === "waiting" || cert.data)
      return fail("Complete your practice before sending a kirtan.", 403);
    if (a.action === "upload") {
      if (!checkRateLimit("recording:" + user_id, 10, 3600000).allowed) return fail("Please try later.", 429);
      const upload = await signedUpload(db, bucket, user_id + "/" + crypto.randomUUID());
      return upload ? jsonWithDeviceCookie(ctx, upload) : fail("Upload unavailable.", 503);
    }
    if (
      !a.path.startsWith(user_id + "/") ||
      !z.uuid().safeParse(a.path.slice(user_id.length + 1)).success ||
      !LEVEL_1_KIRTANS.some((k) => k.id === a.kirtan)
    )
      return fail("Invalid recording.");
    const file = await uploadedFile(db, bucket, a.path);
    if (!file?.size || !/^(audio|video)\//.test(file.type)) return fail("Please upload audio or video.");
    const saved = await db.from("student_kirtans").insert({
      ...match,
      storage_path: a.path,
      mime_type: file.type,
      kirtan_id: a.kirtan,
      words: a.words,
      may_share: a.share,
    });
    if (saved.error) return fail("Could not submit your recording.", 409);
  } else if (a.action === "delete") {
    const recording = submission.data.find((row) => row.id === a.id);
    if (!recording?.storage_path) return fail("Recording unavailable.");
    const updated = await db
      .from("student_kirtans")
      .update({ storage_path: null, may_share: false, ...(recording.status === "waiting" ? { status: "again" } : {}) })
      .eq("id", a.id)
      .eq("status", recording.status)
      .eq("user_id", user_id)
      .select("id")
      .single();
    if (updated.error) return fail("Please refresh and retry.", 409);
    if ((await db.storage.from(bucket).remove([recording.storage_path])).error)
      return fail("Recording detached. Contact support to finish deletion.", 500);
  } else if (a.action === "confirm") {
    const saved = await db
      .from("student_certificates")
      .update({ student_name: a.name, name_confirmed_at: new Date().toISOString() })
      .match(match)
      .is("name_confirmed_at", null)
      .select("id")
      .single();
    if (saved.error) return fail("Please contact the team to correct a confirmed name.");
  } else if (a.action === "close") {
    if (!completed.includes(a.module)) return fail("Finish the lessons in this module first.");
    // NOTEBOOK-PAUSED: without the notebook nobody can write the line, so a module closes with "I have practised this" alone.
    // const note = await db
    //   .from("student_notes")
    //   .select("id")
    //   .eq("user_id", user_id)
    //   .eq("module_id", a.module)
    //   .neq("body", "")
    //   .limit(1);
    // if (!note.data?.length) return fail("Write a line in My notes in one of this module’s lessons first.");
    const saved = await db
      .from("student_module_closings")
      .upsert({ ...match, module_id: a.module }, { onConflict: "user_id,module_id", ignoreDuplicates: true });
    if (saved.error) return fail("Could not save practice.", 500);
  } else if (a.action === "dismiss") {
    const claim = await db
      .from("student_prompts")
      .upsert({ user_id, key: a.key }, { onConflict: "user_id,key", ignoreDuplicates: true })
      .select("key");
    if (claim.error) return fail("Please retry.");
    return jsonWithDeviceCookie(ctx, { show: claim.data.length === 1 });
  } else {
    if (!completed.includes("module-1")) return fail("Finish Module 1 first.", 403);
    const fields = {
      ...match,
      rating: a.rating,
      message: a.message,
      show_name: a.show_name,
      name: a.show_name ? ctx.profile.fullName : "Anonymous student",
      avatar_url: a.show_name ? ctx.profile.avatarUrl : null,
      email: ctx.profile.email,
      is_visible: false,
      decided_at: null,
      featured_place: null,
      reply: null,
      updated_at: new Date().toISOString(),
    };
    const result = review.data
      ? await db.from("reviews").update(fields).match(match)
      : await db.from("reviews").insert(fields);
    if (result.error) return fail("Could not save your review.");
  }
  return jsonWithDeviceCookie(ctx, { ok: true });
}
export { journey as GET, journey as POST };
