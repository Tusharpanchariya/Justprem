import { buildProtectedLessonPlayback } from "@/lib/student/bunnyStream";
import {
  getCachedCourseCatalog,
  getCourseCurriculumData,
  getSingleLessonProgress,
  getStudentSettingsAndNotifications,
  type LessonProgressRecord,
} from "@/lib/student/studentRepository";
import type { StudentAccessContext } from "@/lib/student/studentContext";

type AuthorizedContext = Extract<StudentAccessContext, { authorized: true }>;

export async function buildDashboardViewModel(ctx: AuthorizedContext, courseId = "recorded-bhakti-foundation") {
  const [curriculum, userMeta] = await Promise.all([
    getCourseCurriculumData(courseId, ctx.userId),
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
  const enrolled = ctx.isEnrolledInCourse(courseId);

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
        lessons: modLessons.map((lesson) => {
          const prog = progressMap.get(lesson.id);
          const unlocked = lesson.is_preview || enrolled;
          return {
            id: lesson.id,
            lesson_number: lesson.lesson_number,
            title: lesson.title,
            description: lesson.description,
            lesson_type: lesson.lesson_type,
            duration_seconds: lesson.duration_seconds,
            is_preview: lesson.is_preview,
            status: !unlocked
              ? ("Locked" as const)
              : prog?.status === "completed"
                ? ("Completed" as const)
                : prog?.status === "in_progress"
                  ? ("In Progress" as const)
                  : ("Not Started" as const),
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
  catalog: Awaited<ReturnType<typeof getCachedCourseCatalog>>;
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

  const lessonVideos = catalog.lessonVideos.filter((v) => v.lesson_id === lesson.id);
  const primaryVideo = lessonVideos[0] ?? null;

  const devFallbackUrl =
    !primaryVideo &&
    !lesson.bunny_video_id &&
    lesson.id === "1.1" &&
    process.env.NODE_ENV !== "production"
      ? "/api/student/media/course-video?lessonId=1.1"
      : lesson.preview_video_url;

  const playback = buildProtectedLessonPlayback({
    bunnyLibraryId: primaryVideo?.bunny_library_id ?? lesson.bunny_library_id,
    bunnyVideoId: primaryVideo?.bunny_video_id ?? lesson.bunny_video_id,
    thumbnailUrl: primaryVideo?.thumbnail_url ?? null,
    previewVideoUrl: devFallbackUrl,
    startAtSeconds: progress?.last_position_seconds ?? 0,
  });

  const prevLesson = lessonIndex > 0 ? catalog.lessons[lessonIndex - 1] : null;
  const nextLesson =
    lessonIndex < catalog.lessons.length - 1 ? catalog.lessons[lessonIndex + 1] : null;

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
    lessonVideos: lessonVideos.map((v) => ({
      id: v.id,
      video_title: v.video_title,
      description: v.description,
      duration_seconds: v.video_duration_seconds,
      thumbnail_url: v.thumbnail_url,
    })),
    lessonResources,
    moduleResources,
    quizzes: lessonQuizzes,
    navigation: {
      previous: prevLesson
        ? { id: prevLesson.id, lesson_number: prevLesson.lesson_number, title: prevLesson.title }
        : null,
      next: nextLesson
        ? { id: nextLesson.id, lesson_number: nextLesson.lesson_number, title: nextLesson.title }
        : null,
    },
  };
}

/**
 * Lightweight switch builder used when switching lessons client-side inside the persistent player shell.
 * Skips student_settings, student_notifications, full outline rebuild, and other-lesson progress queries.
 */
export async function buildLessonSwitchPayload(
  ctx: AuthorizedContext,
  courseId: string,
  lessonId: string,
) {
  const [catalog, progress] = await Promise.all([
    getCachedCourseCatalog(courseId),
    getSingleLessonProgress(ctx.userId, lessonId),
  ]);

  const lessonIndex = catalog.lessons.findIndex((l) => l.id === lessonId);
  if (lessonIndex === -1) {
    return { status: "not_found" as const };
  }

  const lesson = catalog.lessons[lessonIndex];
  const enrolled = ctx.isEnrolledInCourse(courseId);
  if (!enrolled && !lesson.is_preview) {
    return { status: "forbidden" as const };
  }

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
    getCourseCurriculumData(courseId, ctx.userId),
    getStudentSettingsAndNotifications(ctx.userId),
  ]);

  const lessonIndex = curriculum.lessons.findIndex((l) => l.id === lessonId);
  if (lessonIndex === -1) {
    return { status: "not_found" as const };
  }

  const lesson = curriculum.lessons[lessonIndex];
  const enrolled = ctx.isEnrolledInCourse(courseId);
  if (!enrolled && !lesson.is_preview) {
    return { status: "forbidden" as const };
  }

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
          status: !(l.is_preview || enrolled)
            ? ("Locked" as const)
            : p?.status === "completed"
              ? ("Completed" as const)
              : p?.status === "in_progress"
                ? ("In Progress" as const)
                : ("Not Started" as const),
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
    },
  };
}
