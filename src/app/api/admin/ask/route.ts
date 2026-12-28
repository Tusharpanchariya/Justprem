import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { studentPeople } from "@/lib/student/studentPeople";
import { academyMail } from "@/lib/academyMail";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return Response.json({ error: "Unavailable" }, { status: 503 });
  const { data, error } = await db.from("lesson_posts").select("*").order("created_at", { ascending: false });
  if (error) return Response.json({ error: "Cannot load messages." }, { status: 500 });
  const people = await studentPeople(
    db,
    data.map((r) => r.user_id),
  );
  return Response.json({ posts: data.map((p) => ({ ...p, name: people.get(p.user_id)?.name })) });
}
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  const parsed = z
    .object({
      id: z.uuid(),
      answer: z.string().trim().min(1).max(8000).optional(),
      is_hidden: z.boolean(),
      is_pinned: z.boolean(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!db || !parsed.success) return Response.json({ error: "Invalid update." }, { status: 400 });
  const { id, answer, ...flags } = parsed.data;
  const { data, error } = await db
    .from("lesson_posts")
    .update({ ...flags, ...(answer ? { answer, answered_at: new Date().toISOString() } : {}) })
    .eq("id", id)
    .select("user_id,body")
    .single();
  if (error) return Response.json({ error: "Could not save." }, { status: 500 });
  if (answer) {
    const to = (await studentPeople(db, [data.user_id])).get(data.user_id)?.email;
    if (
      !to ||
      !(
        await sendTransactionalEmails([
          academyMail({
            to,
            subject: "Your teacher has replied",
            heading: "Ask & Share",
            paragraphs: [data.body, answer],
            button: { label: "Open Ask & Share", url: siteUrl() + "/student/ask" },
          }),
        ])
      ).ok
    )
      return Response.json({ notice: "Reply saved. Email delivery failed." });
  }
  return Response.json({ ok: true });
}
