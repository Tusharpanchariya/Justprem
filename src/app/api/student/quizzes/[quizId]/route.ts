import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getQuizWithQuestionsForStudent } from "@/lib/student/studentRepository";
import { lessonsOpenFor } from "@/lib/student/level2Lessons";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const submitQuizSchema = z.object({
  answers: z.record(z.string(), z.array(z.number().int().min(0).max(20))),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ quizId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const { quizId } = await context.params;
  // Never expose correct_options before submission!
  const quiz = await getQuizWithQuestionsForStudent(quizId, false);
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  if (quiz.scope !== "studio" && !lessonsOpenFor(ctx, quiz.course_id)) {
    return NextResponse.json({ error: "Course enrollment required for this quiz." }, { status: 403 });
  }

  let attempts: Array<{
    id: string;
    score_percent: number;
    passed: boolean;
    submitted_at: string;
  }> = [];

  const admin = createSupabaseAdminClient();
  if (admin && ctx.userId !== LOCAL_TEST_USER_ID) {
    const { data } = await admin
      .from("quiz_attempts")
      .select("id, score_percent, passed, submitted_at")
      .eq("user_id", ctx.userId)
      .eq("quiz_id", quizId)
      .order("submitted_at", { ascending: false })
      .limit(10);
    if (data) attempts = data as typeof attempts;
  }

  return jsonWithDeviceCookie(ctx, {
    quiz: {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      scope: quiz.scope,
      passing_score: quiz.passing_score,
      allow_retake: quiz.scope !== 'studio' || quiz.allow_retake,
      questions: quiz.questions.map((q) => ({
        id: q.id,
        question_type: q.question_type,
        prompt: q.prompt,
        options: q.options,
        sort_order: q.sort_order,
      })),
    },
    attempts,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ quizId: string }> },
) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const { quizId } = await context.params;
  const quiz = await getQuizWithQuestionsForStudent(quizId, true);
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  if (quiz.scope !== "studio" && !lessonsOpenFor(ctx, quiz.course_id)) {
    return NextResponse.json({ error: "Course enrollment required." }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (quiz.scope === "studio" && !quiz.allow_retake && admin && ctx.userId !== LOCAL_TEST_USER_ID) {
    const { count } = await admin
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .eq("quiz_id", quizId);
    if ((count ?? 0) > 0) {
      return NextResponse.json({ error: "Retakes are disabled for this assessment." }, { status: 409 });
    }
  }

  const body = await request.json().catch(()=>null);
  const parsed = submitQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz submission." }, { status: 400 });
  }

  const submitted = parsed.data.answers;
  let correctCount = 0;

  const feedback = quiz.questions.map((question) => {
    const expected = [...question.correct_options].sort((a, b) => a - b);
    const chosen = Array.from(new Set(submitted[question.id] ?? [])).sort((a, b) => a - b);
    const isCorrect =
      expected.length === chosen.length && expected.every((val, idx) => val === chosen[idx]);
    if (isCorrect) correctCount += 1;

    return {
      questionId: question.id,
      isCorrect,
      chosenOptions: chosen,
      correctOptions: expected,
      explanation: question.explanation, source:question.source_text,lesson:question.lesson_id,
    };
  });

  const totalQuestions = quiz.questions.length;
  if(body.checkOnly===true)return jsonWithDeviceCookie(ctx,{feedback:feedback.filter(item=>item.chosenOptions.length>0)});
  // The quiz between two lessons opens the next one, so every question needs an answer. Any score is fine.
  if (quiz.scope === "lesson" && feedback.some((item) => item.chosenOptions.length === 0)) {
    return NextResponse.json({ error: "Please answer every question." }, { status: 400 });
  }
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = scorePercent >= quiz.passing_score;

  if (admin && ctx.userId !== LOCAL_TEST_USER_ID) {
    const {error}=await admin.from("quiz_attempts").insert({
      user_id: ctx.userId,
      quiz_id: quizId,
      answers: submitted,
      score_percent: scorePercent,
      correct_count: correctCount,
      total_questions: totalQuestions,
      passed,
      feedback,
    });
    if(error)return NextResponse.json({error:'Could not save the attempt.'},{status:500});
  }

  return jsonWithDeviceCookie(ctx, {
    scorePercent,
    correctCount,
    totalQuestions,
    passed,
    passingScore: quiz.passing_score,
    feedback,
  });
}
