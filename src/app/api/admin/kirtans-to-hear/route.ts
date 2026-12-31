import { LEVEL_1_KIRTANS } from "@/data/kirtansLevel1";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { studentPeople } from "@/lib/student/studentPeople";
import { getCourseSettings } from "@/lib/academySettings";
import { academyMail } from "@/lib/academyMail";
import { siteUrl } from "@/lib/siteUrl";
import { sendTransactionalEmails } from "@/lib/mailer";
import { z } from "zod";
export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return Response.json({ error: "Unavailable" }, { status: 503 });
  const { data, error } = await db.from("student_kirtans").select("*").order("created_at", { ascending: false });
  if (error) return Response.json({ error: "Unable to load recordings." }, { status: 503 });
  const people = await studentPeople(
    db,
    data.map((r) => r.user_id),
  );
  const items = await Promise.all(
    data.map(async ({ storage_path, ...row }) => ({
      ...row,
      name: people.get(row.user_id)?.name,
      kirtan: LEVEL_1_KIRTANS.find((k) => k.id === row.kirtan_id)?.title,
      url: storage_path
        ? (await db.storage.from("student-kirtans").createSignedUrl(storage_path, 900)).data?.signedUrl
        : null,
    })),
  );
  return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
}
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rename"), id: z.uuid(), name: z.string().trim().min(1).max(120) }),
  z.object({
    action: z.literal("reply"),
    id: z.uuid(),
    words: z.string().trim().min(1).max(3800),
    complete: z.boolean(),
  }),
]);
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const fail = (error: string) => Response.json({ error }, { status: 409 });
  if (!db || !parsed.success) return fail("Please check your response.");
  const a = parsed.data;
  const { data: item } = await db.from("student_kirtans").select("user_id,course_id,status").eq("id", a.id).single();
  if (!item) return fail("Submission unavailable.");
  const match = { user_id: item.user_id, course_id: item.course_id };
  if (a.action === "rename") {
    const saved = await db
      .from("student_certificates")
      .update({ student_name: a.name, name_confirmed_at: new Date().toISOString() })
      .match(match)
      .select("id")
      .single();
    return saved.error
      ? fail("Certificate unavailable.")
      : Response.json({ notice: "Name corrected. Date unchanged." });
  }
  const student = (await studentPeople(db, [item.user_id])).get(item.user_id);
  if (!student?.email) return fail("No student email.");
  const settings = await getCourseSettings(item.course_id);
  const words = a.complete
    ? a.words
    : "Thank you for singing for us. There is one small thing we would love you to practise, and then please send it again.\n\n" +
      a.words;
  const { data: loves, error } = await db.rpc("answer_student_kirtan", {
    p_id: a.id,
    p_complete: a.complete,
    p_words: words,
    p_name: student.name,
    p_note: settings.certificateNote,
  });
  if (error) return fail("Unable to complete this submission. Check its status and course progress.");
  const heading = a.complete ? "Your certificate is ready" : "Sing it once more";
  const messages = [
    academyMail({
      to: student.email,
      subject: heading,
      heading,
      paragraphs: [
        words,
        ...(loves
          ? [
              "Your " +
                loves +
                " loves are now a gift of €" +
                (loves / settings.lovesPerEuro).toFixed(2) +
                ". Use it for your own harmonium, a book, or the next step on the path.",
            ]
          : []),
      ],
      button: { label: a.complete ? "Open my certificate" : "My Progress", url: siteUrl() + "/student/progress" },
    }),
  ];
  if (a.complete) {
    const review = await db.from("reviews").select("id").match(match).maybeSingle();
    if (!review.data && !review.error)
      messages.push(
        academyMail({
          to: student.email,
          subject: "How is your journey so far?",
          heading: "How is your journey so far?",
          paragraphs: ["A few words from you can help someone else to begin."],
          button: { label: "Write a review", url: siteUrl() + "/student/progress#review" },
        }),
      );
  }
  const sent = await sendTransactionalEmails(messages);
  return Response.json({
    notice: sent.ok ? "Saved and emailed." : "Saved. Check email delivery before contacting the student.",
  });
}
