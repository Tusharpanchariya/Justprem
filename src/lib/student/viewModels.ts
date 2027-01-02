import { LEVEL_2_ID, level2IsLive } from "@/lib/coursePricing";
import { isVoice } from "@/lib/i18n/voices";
import { lessonPlayback } from "@/lib/student/bunnyStream";
import {
  getCachedCourseCatalog,
  getCourseCurriculumData,
  getStudentSettingsAndNotifications,
  type LessonProgressRecord,
} from "@/lib/student/studentRepository";
import { isLevel2Team, lessonsOpenFor } from "@/lib/student/level2Lessons";
import type { StudentAccessContext } from "@/lib/student/studentContext";

type Curriculum = Awaited<ReturnType<typeof getCourseCurriculumData>>;
export type LessonStatus = "Completed" | "In Progress" | "Not Started" | "Waiting" | "Locked";

/** "Locked" needs the course. "Waiting" opens when the lesson before it is finished. */
function lessonStatus(lesson: { id: string; is_preview: boolean }, enrolled: boolean, curriculum: Curriculum, progress?: LessonProgressRecord | null): LessonStatus {
  if (!enrolled && !lesson.is_preview) return "Locked";
  if (enrolled && !curriculum.openLessons.has(lesson.id)) return "Waiting";
  if (progress?.status === "completed") return "Completed";
  return progress?.status === "in_progress" ? "In Progress" : "Not Started";
}

type AuthorizedContext = Extract<StudentAccessContext, { authorized: true }>;

/** Until Level 2 opens, not even the names of its lessons leave the server, except for the team. */
async function curriculumFor(ctx: AuthorizedContext, courseId: string): Promise<Curriculum> {
  const curriculum = await getCourseCurriculumData(courseId, ctx.userId, isLevel2Team(ctx, courseId));
  if (courseId !== LEVEL_2_ID || level2IsLive(Date.now()) || lessonsOpenFor(ctx, courseId)) return curriculum;
  return { ...curriculum, modules: [], lessons: [], moduleResources: [], lessonResources: [], quizzes: [] };
}

/** Level 2 has its own page in the student area once it has lessons and this person may see them. */
export const hasLevel2Lessons = async (ctx: AuthorizedContext) =>
  lessonsOpenFor(ctx, LEVEL_2_ID) && (await getCachedCourseCatalog(LEVEL_2_ID)).lessons.length > 0;

export async function buildDashboardViewModel(ctx: AuthorizedContext, courseId = "recorded-bhakti-foundation") {
  const [curriculum, userMeta] = await Promise.all([
    curriculumFor(ctx, courseId),
    getStudentSettingsAndNotifications(ctx.userId),
  ]);

  const progressMap = new Map(curriculum.progressList.map((p) => [p.lesson_id, p]));
  const totalLessons = curriculum.lessons.length;
  const completedCount = curriculum.lessons.filter(
    (l) => progressMap.get(l.id)?.status === "completed",
  ).length;
  const inProgressCount = curriculum.lessons.filter(
    (l) => progressMap.get(l.id)?.status === "in_progress",
  ).length;
  const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const lastAccessedIncomplete = curriculum.progressList
    .filter((p) => p.status === "in_progress")
    .sort((a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime())[0];

  const nextLesson =
    (lastAccessedIncomplete
      ? curriculum.lessons.find((l) => l.id === lastAccessedIncomplete.lesson_id)
      : undefined) ||
    curriculum.lessons.find((l) => progressMap.get(l.id)?.status !== "completed") ||
    null;
  const enrolled = lessonsOpenFor(ctx, courseId);

  const recentLessons = [...curriculum.progressList]
    .sort(
      (a, b) =>
        new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime(),
    )
    .slice(0, 3)
    .flatMap((progress) => {
      const lesson = curriculum.lessons.find((item) => item.id === progress.lesson_id);
      if (!lesson || (!enrolled && !lesson.is_preview)) return [];
      const courseModule = curriculum.modules.find((item) => item.id === lesson.module_id);
      return [{
        id: lesson.id,
        title: lesson.title,
        lessonNumber: lesson.lesson_number,
        moduleNumber: courseModule?.module_number ?? null,
        status: progress.status,
        lastAccessedAt: progress.last_accessed_at,
      }];
    });

  return {
    mode: ctx.mode,
    dbMigrated: curriculum.dbMigrated,
    profile: ctx.profile,
    enrolled,
    enrolledCourseIds: ctx.enrolledCourseIds,
    course: curriculum.course,
    summary: {
      totalModules: curriculum.modules.length,
      totalLessons,
      completedLessons: completedCount,
      inProgressLessons: inProgressCount,
      progressPercent,
      continueLessonId: nextLesson?.id ?? null,
      continueLessonTitle: nextLesson ? `${nextLesson.lesson_number} ${nextLesson.title}` : null,
    },
    recentLessons,
    modules: curriculum.modules.map((mod) => {
      const modLessons = curriculum.lessons.filter((l) => l.module_id === mod.id);
      const completedInMod = modLessons.filter(
        (l) => progressMap.get(l.id)?.status === "completed",
      ).length;
      const inProgressInMod = modLessons.filter(
        (l) => progressMap.get(l.id)?.status === "in_progress",
      ).length;
      const modResources = curriculum.moduleResources.filter((r) => r.module_id === mod.id);
      const modLessonResources = curriculum.lessonResources.filter(
        (r) => r.module_id === mod.id || modLessons.some((l) => l.id === r.lesson_id),
      );

      return {
        ...mod,
        totalLessons: modLessons.length,
        completedLessons: completedInMod,
        status:
          modLessons.length > 0 && completedInMod === modLessons.length
            ? ("Completed" as const)
            : completedInMod > 0 || inProgressInMod > 0
              ? ("In Progress" as const)
              : ("Not Started" as const),
        resources: enrolled ? modResources : [],
        lessonResources: enrolled ? modLessonResources : [],
        quizzes: curriculum.quizzes
          // The quiz of a lesson shows up here once that lesson is open.
          .filter((quiz) => quiz.scope !== "lesson" || curriculum.openLessons.has(quiz.lesson_id ?? ""))
          .filter((quiz) => quiz.scope !== "studio" && (quiz.module_id === mod.id || modLessons.some((l) => l.id === quiz.lesson_id)))
          .map(({ id, title, description, questionCount }) => ({ id, title, description, questionCount })),
        lessons: modLessons.map((lesson) => {
          const prog = progressMap.get(lesson.id);
          return {
            id: lesson.id,
            lesson_number: lesson.lesson_number,
            title: lesson.title,
            description: lesson.description,
            lesson_type: lesson.lesson_type,
            duration_seconds: lesson.duration_seconds,
            is_preview: lesson.is_preview,
            status: lessonStatus(lesson, enrolled, curriculum, prog),
            last_position_seconds: prog?.last_position_seconds ?? 0,
            resourceCount: curriculum.lessonResources.filter((r) => r.lesson_id === lesson.id).length,
          };
        }),
      };
    }),
    notifications: userMeta.notifications,
    settings: userMeta.settings,
  };
}

function assembleLessonViewPayload(params: {
  catalog: Curriculum;
  lessonIndex: number;
  enrolled: boolean;
  progress: LessonProgressRecord | null;
}) {
  const { catalog, lessonIndex, enrolled, progress } = params;
  const lesson = catalog.lessons[lessonIndex];
  const mod = catalog.modules.find((m) => m.id === lesson.module_id) || null;

  const lessonResources = enrolled
    ? catalog.lessonResources.filter((r) => r.lesson_id === lesson.id)
    : [];
  const moduleResources =
    enrolled && mod ? catalog.moduleResources.filter((r) => r.module_id === mod.id) : [];
  const lessonQuizzes = catalog.quizzes.filter(
    (q) => q.lesson_id === lesson.id || (mod && q.module_id === mod.id && q.scope === "module"),
  );

  const lessonQuiz = enrolled ? catalog.quizzes.find((q) => q.scope === "lesson" && q.lesson_id === lesson.id && q.questionCount > 0) : null;

  const playback = lessonPlayback(lesson.id);

  const prevLesson = lessonIndex > 0 ? catalog.lessons[lessonIndex - 1] : null;
  const nextLesson =
    lessonIndex < catalog.lessons.length - 1 ? catalog.lessons[lessonIndex + 1] : null;
  const nextIsOpen = Boolean(nextLesson && (!enrolled || catalog.openLessons.has(nextLesson.id)));

  return {
    module: mod,
    lesson: {
      id: lesson.id,
      lesson_number: lesson.lesson_number,
      title: lesson.title,
      description: lesson.description,
      lesson_type: lesson.lesson_type,
      content_markdown: lesson.content_markdown,
      practice_instructions: lesson.practice_instructions,
      duration_seconds: lesson.duration_seconds,
      screenshot_policy: lesson.screenshot_policy,
    },
    progress: progress ?? {
      lesson_id: lesson.id,
      status: "not_started" as const,
      watch_seconds: 0,
      last_position_seconds: 0,
      duration_seconds: lesson.duration_seconds,
    },
    playback,
    lessonVideos: [],
    lessonResources,
    moduleResources,
    quizzes: lessonQuizzes,
    lessonQuiz: lessonQuiz
      ? { id: lessonQuiz.id, questionCount: lessonQuiz.questionCount, toDo: catalog.quizToDo.has(lesson.id) }
      : null,
    navigation: {
      previous: prevLesson
        ? { id: prevLesson.id, lesson_number: prevLesson.lesson_number, title: prevLesson.title }
        : null,
      next: nextLesson
        ? { id: nextLesson.id, lesson_number: nextLesson.lesson_number, title: nextLesson.title, open: nextIsOpen }
        : null,
    },
  };
}

/**
 * Lightweight switch builder used when switching lessons client-side inside the persistent player shell.
 * Skips student_settings, student_notifications and the full outline rebuild.
 */
export async function buildLessonSwitchPayload(
  ctx: AuthorizedContext,
  courseId: string,
  lessonId: string,
) {
  const catalog = await curriculumFor(ctx, courseId);
  const progress = catalog.progressList.find((item) => item.lesson_id === lessonId) ?? null;

  const lessonIndex = catalog.lessons.findIndex((l) => l.id === lessonId);
  if (lessonIndex === -1) {
    return { status: "not_found" as const };
  }

  const lesson = catalog.lessons[lessonIndex];
  const enrolled = lessonsOpenFor(ctx, courseId);
  if (!enrolled && !lesson.is_preview) {
    return { status: "forbidden" as const };
  }
  if (enrolled && !catalog.openLessons.has(lesson.id)) return { status: "waiting" as const };

  return {
    status: "ok" as const,
    data: assembleLessonViewPayload({ catalog, lessonIndex, enrolled, progress }),
  };
}

export async function buildLessonPlayerViewModel(
  ctx: AuthorizedContext,
  courseId: string,
  lessonId: string,
) {
  const [curriculum, userMeta] = await Promise.all([
    curriculumFor(ctx, courseId),
    getStudentSettingsAndNotifications(ctx.userId),
  ]);

  const lessonIndex = curriculum.lessons.findIndex((l) => l.id === lessonId);
  if (lessonIndex === -1) {
    return { status: "not_found" as const };
  }

  const lesson = curriculum.lessons[lessonIndex];
  const enrolled = lessonsOpenFor(ctx, courseId);
  if (!enrolled && !lesson.is_preview) {
    return { status: "forbidden" as const };
  }
  if (enrolled && !curriculum.openLessons.has(lesson.id)) return { status: "waiting" as const };

  const progressMap = new Map(curriculum.progressList.map((p) => [p.lesson_id, p]));
  const progress = progressMap.get(lesson.id) || null;
  const lessonPayload = assembleLessonViewPayload({
    catalog: curriculum,
    lessonIndex,
    enrolled,
    progress,
  });

  const outline = curriculum.modules.map((m) => ({
    id: m.id,
    module_number: m.module_number,
    title: m.title,
    lessons: curriculum.lessons
      .filter((l) => l.module_id === m.id)
      .map((l) => {
        const p = progressMap.get(l.id);
        return {
          id: l.id,
          lesson_number: l.lesson_number,
          title: l.title,
          lesson_type: l.lesson_type,
          duration_seconds: l.duration_seconds,
          status: lessonStatus(l, enrolled, curriculum, p),
        };
      }),
  }));

  return {
    status: "ok" as const,
    data: {
      mode: ctx.mode,
      profile: {
        fullName: ctx.profile.fullName,
        avatarUrl: ctx.profile.avatarUrl,
      },
      notifications: userMeta.notifications,
      initialTheme: userMeta.settings.theme,
      course: curriculum.course,
      ...lessonPayload,
      outline,
      voices: ctx.enrolledCourseIds.filter(isVoice),
    },
  };
}
