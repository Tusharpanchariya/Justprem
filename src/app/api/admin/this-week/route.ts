import { z } from "zod";
import { EXTRAS_BUCKET, plainWord } from "@/lib/academy/week";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { LEVEL_1_ID as course_id } from "@/lib/coursePricing";
import { signedUpload, uploadedFile } from "@/lib/storage/signedUpload";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upload") }),
  z.object({
    action: z.literal("add"),
    word: z.string().trim().max(60).refine((word) => plainWord(word).length >= 3),
    title: z.string().trim().min(1).max(120),
    note: z.string().trim().max(500),
    last_day: z.iso.date(),
    path: z.uuid(),
    file_name: z.string().trim().min(1).max(160),
  }),
  z.object({ action: z.literal("open"), id: z.uuid(), is_open: z.boolean() }),
]);
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return fail("The database is not connected.", 503);
  const [words, opens] = await Promise.all([
    db.from("course_secret_words").select("id,word,title,note,last_day,is_open,file_name").eq("course_id", course_id).order("created_at", { ascending: false }),
    db.from("student_secret_opens").select("word_id"),
  ]);
  if (words.error || opens.error) return fail("The words could not be loaded. Has the new SQL file been run?", 503);
  return Response.json({ words: words.data.map((row) => ({ ...row, opened: opens.data.filter((open) => open.word_id === row.id).length })) });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return fail("The database is not connected.", 503);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Please fill in the word with at least three letters, the title, the last day and the file.");
  const input = parsed.data;

  if (input.action === "upload") {
    const upload = await signedUpload(db, EXTRAS_BUCKET, crypto.randomUUID());
    return upload ? Response.json(upload) : fail("The file could not be uploaded. Please try again.", 502);
  }
  if (input.action === "open") {
    const { error } = await db.from("course_secret_words").update({ is_open: input.is_open }).eq("id", input.id);
    return error ? fail("This could not be saved.", 500) : Response.json({ ok: true });
  }
  const file = await uploadedFile(db, EXTRAS_BUCKET, input.path);
  if (!file?.size || !/^(audio|video)\/|^application\/pdf$/.test(file.type)) return fail("Please choose a PDF or a recording.");
  const { error } = await db.from("course_secret_words").insert({
    course_id,
    word: input.word,
    title: input.title,
    note: input.note,
    last_day: input.last_day,
    file_path: input.path,
    file_name: input.file_name,
  });
  return error ? fail("The word could not be saved.", 500) : Response.json({ ok: true });
}
