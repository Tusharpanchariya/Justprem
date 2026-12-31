import { revalidateTag } from "next/cache";
import { COURSE_CATALOG_TAG } from "@/lib/cacheTags";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { lessons } from "@/lib/academy/path";
const question = z
  .object({
    id: z.uuid(),
    prompt: z.string().trim().min(1).max(2000),
    question_type: z.enum(["multiple_choice", "true_false", "multiple_select"]),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(5),
    correct_options: z.array(z.number().int().min(0)).min(1).max(5),
    explanation: z.string().max(4000),
    source_text: z.string().max(500).default(""),
    lesson_id: z.string().nullable().optional(),
  })
  .refine(
    (q) =>
      q.correct_options.every((n) => n < q.options.length) &&
      new Set(q.correct_options).size === q.correct_options.length &&
      (q.question_type === "multiple_select" || q.correct_options.length === 1),
  );
const schema = z.object({
  id: z.string().max(120),
  publish: z.boolean(),
  /** The story above the questions. Only a lesson's quiz has one. */
  title: z.string().trim().min(1).max(200),
  story: z.string().trim().max(6000),
  required: z.boolean(),
  questions: z.array(question).min(1).max(100),
});
const place = (lessonId: string | null) => lessons.findIndex((lesson) => lesson.id === lessonId);

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const result = await createSupabaseAdminClient()
    ?.from("quizzes")
    .select("id,title,description,scope,lesson_id,is_required,module_id,draft,quiz_questions(*)")
    .eq("course_id", LEVEL_1_ID)
    .order("module_id");
  if (!result || result.error) return Response.json({ error: "Cannot load quizzes." }, { status: 503 });
  return Response.json({
    quizzes: result.data
      .map((q) => {
        // Older drafts are only the list of questions.
        const draft = Array.isArray(q.draft) ? { questions: q.draft } : q.draft;
        return {
          id: q.id,
          title: q.title,
          story: q.description,
          required: q.is_required,
          module: q.module_id,
          lesson: q.scope === "lesson" ? q.lesson_id : null,
          isDraft: Boolean(draft),
          questions: q.quiz_questions.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order),
          ...draft,
        };
      })
      .sort((a, b) => place(a.lesson) - place(b.lesson)),
  });
}
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient(),
    input = schema.safeParse(await request.json().catch(() => null));
  const invalid = () => Response.json({ error: "Check the questions, answers and lesson links." }, { status: 400 });
  if (!db || !input.success) return invalid();
  const { id, questions, publish, title, story, required } = input.data;
  const { data } = await db.from("quizzes").select("module_id").eq("course_id", LEVEL_1_ID).eq("id", id).single();
  if (
    !data ||
    new Set(questions.map((q) => q.id)).size !== questions.length ||
    questions.some((q) => q.lesson_id && !lessons.some((l) => l.id === q.lesson_id && l.moduleId === data.module_id))
  )
    return invalid();
  if (publish) {
    const saved = await db.from("quizzes").update({ title, description: story, is_required: required }).eq("id", id);
    if (saved.error) return Response.json({ error: "Could not save the story." }, { status: 500 });
  }
  const result = publish
    ? await db.rpc("publish_quiz", { p_quiz_id: id, p_questions: questions })
    : await db.from("quizzes").update({ draft: { questions, title, story, required } }).eq("id", id);
  if (publish && !result.error) revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
  return result.error
    ? Response.json({ error: "Could not save questions." }, { status: 500 })
    : Response.json({ notice: publish ? "Published." : "Draft saved." });
}
