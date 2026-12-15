import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getCourseCurriculumData, getStudentStudioData } from "@/lib/student/studentRepository";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const courseId = "recorded-bhakti-foundation";
  const [curriculum, studio] = await Promise.all([
    getCourseCurriculumData(courseId, ctx.userId),
    getStudentStudioData(ctx.userId),
  ]);

  const progressMap = new Map(curriculum.progressList.map((p) => [p.lesson_id, p]));
  const totalLessons = curriculum.lessons.length;
  const completedLessons = curriculum.lessons.filter(
    (l) => progressMap.get(l.id)?.status === "completed",
  ).length;
  const inProgressLessons = curriculum.lessons.filter(
    (l) => progressMap.get(l.id)?.status === "in_progress",
  ).length;
  const remainingLessons = Math.max(0, totalLessons - completedLessons);
  const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const moduleBreakdown = curriculum.modules.map((mod) => {
    const modLessons = curriculum.lessons.filter((l) => l.module_id === mod.id);
    const done = modLessons.filter((l) => progressMap.get(l.id)?.status === "completed").length;
    return {
      id: mod.id,
      moduleNumber: mod.module_number,
      title: mod.title,
      completed: done,
      total: modLessons.length,
      percent: modLessons.length > 0 ? Math.round((done / modLessons.length) * 100) : 0,
    };
  });

  let quizAttempts: Array<{
    id: string;
    quiz_id: string;
    score_percent: number;
    passed: boolean;
    submitted_at: string;
  }> = [];

  const admin = createSupabaseAdminClient();
  if (admin && ctx.userId !== LOCAL_TEST_USER_ID) {
    const { data } = await admin
      .from("quiz_attempts")
      .select("id, quiz_id, score_percent, passed, submitted_at")
      .eq("user_id", ctx.userId)
      .order("submitted_at", { ascending: false })
      .limit(25);
    if (data) quizAttempts = data as typeof quizAttempts;
  }

  const recentLessons = curriculum.progressList
    .slice()
    .sort((a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime())
    .slice(0, 6)
    .map((p) => {
      const lesson = curriculum.lessons.find((l) => l.id === p.lesson_id);
      return {
        lessonId: p.lesson_id,
        title: lesson ? `${lesson.lesson_number} ${lesson.title}` : p.lesson_id,
        status: p.status,
        lastAccessedAt: p.last_accessed_at,
      };
    });

  const milestones = [
    {
      id: "first-lesson",
      title: "First Step on the Path",
      description: "Complete your first 108 Harmonium Course lesson.",
      achieved: completedLessons >= 1,
    },
    {
      id: "halfway",
      title: "Foundational Rhythm",
      description: "Complete at least 50% of course lessons.",
      achieved: overallPercent >= 50,
    },
    {
      id: "module-4-passed",
      title: "Harmony & Chords Unlocked",
      description: "Pass the Module 04 Scales & Chords assessment.",
      achieved: quizAttempts.some((a) => a.quiz_id === "quiz-module-4" && a.passed),
    },
    {
      id: "course-complete",
      title: "108 Harmonium Graduate",
      description: "Complete all 21 lessons across the 5 modules.",
      achieved: completedLessons === totalLessons && totalLessons > 0,
    },
  ];

  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile: {
      fullName: ctx.profile.fullName,
      avatarUrl: ctx.profile.avatarUrl,
    },
    overall: {
      totalLessons,
      completedLessons,
      inProgressLessons,
      remainingLessons,
      overallPercent,
      totalPracticeMinutes: Math.round(
        studio.history.reduce((sum, item) => sum + (item.duration_seconds || 0), 0) / 60,
      ),
    },
    moduleBreakdown,
    quizAttempts,
    practiceHistory: studio.history,
    recentLessons,
    milestones,
  });
}
