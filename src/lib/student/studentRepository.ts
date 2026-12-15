import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  COURSE_108_RECORD,
  FALLBACK_CHORDS,
  FALLBACK_EXERCISES,
  FALLBACK_KIRTAN_LIST,
  FALLBACK_LESSON_RESOURCES,
  FALLBACK_LESSONS,
  FALLBACK_MODULE_RESOURCES,
  FALLBACK_MODULES,
  FALLBACK_PROGRESSIONS,
  FALLBACK_QUIZZES,
  FALLBACK_RAGAS,
  FALLBACK_SCALES,
  type CourseModuleRecord,
  type CourseRecord,
  type CourseVideoAssetRecord,
  type KirtanLyricLine,
  type KirtanRecord,
  type LessonRecord,
  type QuizQuestionRecord,
  type QuizRecord,
  type ResourceRecord,
} from "@/lib/student/catalogData";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

export type LessonProgressRecord = {
  lesson_id: string;
  status: "not_started" | "in_progress" | "completed";
  watch_seconds: number;
  last_position_seconds: number;
  duration_seconds: number;
  last_accessed_at: string;
  completed_at: string | null;
};

export type StudentSettingsRecord = {
  theme: "light" | "dark" | "system";
  learning_reminders: boolean;
  course_updates: boolean;
  account_notifications: boolean;
  email_notifications: boolean;
  marketing_consent: boolean;
  deletion_requested_at: string | null;
};

export const DEFAULT_STUDENT_SETTINGS: StudentSettingsRecord = {
  theme: "light",
  learning_reminders: true,
  course_updates: true,
  account_notifications: true,
  email_notifications: true,
  marketing_consent: false,
  deletion_requested_at: null,
};

function isMissingSchemaError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || Boolean(error.message?.includes("does not exist"));
}

/**
 * Caches non-sensitive public course structure (courses, modules, lesson metadata, resource metadata, quiz headers).
 * Private per-user data (enrollments, progress, quiz answers, signed URLs) is NEVER cached across accounts.
 */
export const getCachedCourseCatalog = unstable_cache(
  async (courseId: string) => {
    const admin = createSupabaseAdminClient();
    let dbMigrated = true;

    let course: CourseRecord = COURSE_108_RECORD;
    let modules: CourseModuleRecord[] = FALLBACK_MODULES;
    let lessons: LessonRecord[] = FALLBACK_LESSONS;
    let moduleResources: ResourceRecord[] = FALLBACK_MODULE_RESOURCES;
    let lessonResources: ResourceRecord[] = FALLBACK_LESSON_RESOURCES;
    let lessonVideos: CourseVideoAssetRecord[] = [];
    let quizzes: Array<Omit<QuizRecord, "questions"> & { questionCount: number }> = FALLBACK_QUIZZES.map((q) => ({
      ...q,
      questionCount: q.questions.length,
    }));

    if (!admin) {
      return { dbMigrated: false, course, modules, lessons, moduleResources, lessonResources, lessonVideos, quizzes };
    }

    const [courseRes, modRes, lessonRes, modResFiles, lessonResFiles, videoRes, quizRes] = await Promise.all([
      admin.from("courses").select("*").eq("id", courseId).maybeSingle(),
      admin.from("course_modules").select("*").eq("course_id", courseId).eq("is_published", true).order("sort_order"),
      admin.from("lessons").select("*").eq("course_id", courseId).eq("is_published", true).order("sort_order"),
      admin.from("course_resources").select("*").eq("course_id", courseId).eq("is_published", true).order("sort_order"),
      admin.from("lesson_resources").select("*").eq("course_id", courseId).eq("is_published", true).order("sort_order"),
      admin
        .from("course_videos")
        .select("id, course_id, module_id, lesson_id, bunny_library_id, bunny_video_id, video_title, description, video_duration_seconds, thumbnail_url, display_order")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .eq("processing_status", "ready")
        .order("display_order"),
      admin.from("quizzes").select("id, course_id, module_id, lesson_id, scope, title, description, passing_score, allow_retake, is_required, quiz_questions(id)").eq("course_id", courseId).eq("is_published", true),
    ]);

    if (isMissingSchemaError(courseRes.error) || isMissingSchemaError(modRes.error) || isMissingSchemaError(lessonRes.error)) {
      dbMigrated = false;
    } else {
      if (courseRes.data) course = courseRes.data as CourseRecord;
      if (modRes.data?.length) modules = modRes.data as CourseModuleRecord[];
      if (lessonRes.data?.length) lessons = lessonRes.data as LessonRecord[];

      const lessonModuleLookup = new Map(lessons.map((l) => [l.id, l.module_id]));
      const seenKeys = new Set<string>();

      if (!modResFiles.error) {
        moduleResources = [];
        lessonResources = [];

        const mapUnifiedRow = (row: Record<string, unknown>, forceScope?: "module" | "lesson"): ResourceRecord => {
          const lessonIdRaw = row.lesson_id ? String(row.lesson_id) : null;
          const resolvedScope: "module" | "lesson" = forceScope ?? (lessonIdRaw ? "lesson" : "module");
          const moduleIdResolved = row.module_id
            ? String(row.module_id)
            : lessonIdRaw
              ? lessonModuleLookup.get(lessonIdRaw) || undefined
              : undefined;

          return {
            id: String(row.id),
            scope: resolvedScope,
            course_id: String(row.course_id),
            module_id: moduleIdResolved,
            lesson_id: lessonIdRaw,
            title: String(row.resource_name || row.title || "Course PDF"),
            resource_kind: String(row.resource_kind || row.resource_type || "study_guide"),
            resource_type: String(row.resource_type || (resolvedScope === "lesson" ? "lesson_pdf" : "module_pdf")),
            description: row.description ? String(row.description) : null,
            file_name: String(row.original_file_name || row.file_name || "document.pdf"),
            original_file_name: String(row.original_file_name || row.file_name || "document.pdf"),
            mime_type: String(row.mime_type || "application/pdf"),
            storage_bucket: String(row.storage_bucket || "course-materials"),
            storage_path: String(row.storage_path),
            file_size_bytes: Number(row.file_size ?? row.file_size_bytes ?? 0),
            display_order: Number(row.display_order ?? row.sort_order ?? 1),
            created_at: row.created_at ? String(row.created_at) : undefined,
          };
        };

        for (const row of (modResFiles.data || []) as Array<Record<string, unknown>>) {
          const item = mapUnifiedRow(row);
          const dedupeKey = `${item.storage_bucket}:${item.storage_path}`;
          if (seenKeys.has(dedupeKey)) continue;
          seenKeys.add(dedupeKey);
          if (item.scope === "lesson") {
            lessonResources.push(item);
          } else {
            moduleResources.push(item);
          }
        }

        if (!lessonResFiles.error && lessonResFiles.data?.length) {
          for (const row of lessonResFiles.data as Array<Record<string, unknown>>) {
            const item = mapUnifiedRow(row, "lesson");
            const dedupeKey = `${item.storage_bucket}:${item.storage_path}`;
            if (seenKeys.has(dedupeKey)) continue;
            seenKeys.add(dedupeKey);
            lessonResources.push(item);
          }
        }

        moduleResources.sort((a, b) => (a.display_order ?? 1) - (b.display_order ?? 1));
        lessonResources.sort((a, b) => (a.display_order ?? 1) - (b.display_order ?? 1));
      }
      if (!videoRes.error && videoRes.data?.length) {
        lessonVideos = (videoRes.data as Array<Record<string, unknown>>).map((v) => ({
          id: String(v.id),
          course_id: String(v.course_id),
          module_id: String(v.module_id),
          lesson_id: String(v.lesson_id),
          bunny_library_id: String(v.bunny_library_id),
          bunny_video_id: String(v.bunny_video_id),
          video_title: String(v.video_title),
          description: v.description ? String(v.description) : null,
          video_duration_seconds:
            v.video_duration_seconds !== null && v.video_duration_seconds !== undefined
              ? Number(v.video_duration_seconds)
              : null,
          thumbnail_url: v.thumbnail_url ? String(v.thumbnail_url) : null,
          display_order: Number(v.display_order ?? 1),
        }));
      }
      if (quizRes.data?.length) {
        quizzes = (quizRes.data as Array<Record<string, unknown>>).map((q) => ({
          id: String(q.id),
          course_id: String(q.course_id),
          module_id: (q.module_id as string | null) ?? null,
          lesson_id: (q.lesson_id as string | null) ?? null,
          scope: (q.scope as "lesson" | "module" | "studio") || "module",
          title: String(q.title),
          description: String(q.description || ""),
          passing_score: Number(q.passing_score || 70),
          allow_retake: Boolean(q.allow_retake),
          is_required: Boolean(q.is_required),
          questionCount: Array.isArray(q.quiz_questions) ? q.quiz_questions.length : 0,
        }));
      }
    }

    return { dbMigrated, course, modules, lessons, moduleResources, lessonResources, lessonVideos, quizzes };
  },
  ["jp-course-catalog-v1"],
  { revalidate: 120 },
);

const getCachedStudioCatalog = unstable_cache(
  async () => {
    const admin = createSupabaseAdminClient();
    let kirtans: KirtanRecord[] = FALLBACK_KIRTAN_LIST;
    let scales = FALLBACK_SCALES;
    let ragas = FALLBACK_RAGAS;
    let chords = FALLBACK_CHORDS;
    let progressions = FALLBACK_PROGRESSIONS;
    let exercises = FALLBACK_EXERCISES;

    if (!admin) {
      return { kirtans, scales, ragas, chords, progressions, exercises };
    }

    const [kRes, sRes, rRes, cRes, pRes, eRes] = await Promise.all([
      admin.from("kirtans").select("*, kirtan_lyrics(*)").eq("is_published", true).order("sort_order"),
      admin.from("musical_scales").select("*").order("sort_order"),
      admin.from("ragas").select("*").order("sort_order"),
      admin.from("chord_library").select("*").order("sort_order"),
      admin.from("chord_progressions").select("*").order("sort_order"),
      admin.from("practice_exercises").select("*").order("sort_order"),
    ]);

    if (!isMissingSchemaError(kRes.error) && kRes.data?.length) {
      kirtans = (kRes.data as Array<Record<string, unknown>>).map((row) => ({
        id: String(row.id),
        slug: String(row.slug),
        title: String(row.title),
        level: String(row.level),
        deity_category: String(row.deity_category),
        original_key: String(row.original_key),
        learning_key: String(row.learning_key),
        scale_type: (row.scale_type as "Major" | "Minor") || "Major",
        tempo: String(row.tempo),
        description: String(row.description || ""),
        meaning: String(row.meaning || ""),
        cover_image: String(row.cover_image || "/course_images/justprem-kirtan.png"),
        audio_url: (row.audio_url as string | null) ?? null,
        bunny_video_id: (row.bunny_video_id as string | null) ?? null,
        pdf_storage_path: (row.pdf_storage_path as string | null) ?? null,
        pdf_file_name: (row.pdf_file_name as string | null) ?? null,
        is_public_preview: Boolean(row.is_public_preview),
        sort_order: Number(row.sort_order || 1),
        lyrics: Array.isArray(row.kirtan_lyrics)
          ? (row.kirtan_lyrics as KirtanLyricLine[]).sort((a, b) => a.line_order - b.line_order)
          : [],
      }));
    }
    if (!isMissingSchemaError(sRes.error) && sRes.data?.length) scales = sRes.data as typeof FALLBACK_SCALES;
    if (!isMissingSchemaError(rRes.error) && rRes.data?.length) ragas = rRes.data as typeof FALLBACK_RAGAS;
    if (!isMissingSchemaError(cRes.error) && cRes.data?.length) chords = cRes.data as typeof FALLBACK_CHORDS;
    if (!isMissingSchemaError(pRes.error) && pRes.data?.length) progressions = pRes.data as typeof FALLBACK_PROGRESSIONS;
    if (!isMissingSchemaError(eRes.error) && eRes.data?.length) exercises = eRes.data as typeof FALLBACK_EXERCISES;

    return { kirtans, scales, ragas, chords, progressions, exercises };
  },
  ["jp-studio-catalog-v1"],
  { revalidate: 120 },
);

export async function getSingleLessonProgress(
  userId: string,
  lessonId: string,
): Promise<LessonProgressRecord | null> {
  if (userId === LOCAL_TEST_USER_ID) return null;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("lesson_progress")
    .select("lesson_id, status, watch_seconds, last_position_seconds, duration_seconds, last_accessed_at, completed_at")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  if (error || !data) return null;
  return data as LessonProgressRecord;
}

export async function getCourseCurriculumData(courseId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const [catalog, progressRes] = await Promise.all([
    getCachedCourseCatalog(courseId),
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin
          .from("lesson_progress")
          .select("lesson_id, status, watch_seconds, last_position_seconds, duration_seconds, last_accessed_at, completed_at")
          .eq("user_id", userId)
          .eq("course_id", courseId)
      : Promise.resolve({ data: null, error: null }),
  ]);

  const progressList =
    !progressRes.error && progressRes.data ? (progressRes.data as LessonProgressRecord[]) : [];

  return {
    ...catalog,
    progressList,
  };
}

export async function getQuizWithQuestionsForStudent(quizId: string, includeCorrectAnswers = false): Promise<QuizRecord | null> {
  const admin = createSupabaseAdminClient();

  if (admin) {
    const { data, error } = await admin
      .from("quizzes")
      .select("*, quiz_questions(*)")
      .eq("id", quizId)
      .eq("is_published", true)
      .maybeSingle();

    if (!isMissingSchemaError(error) && data) {
      const questionsRaw = Array.isArray((data as Record<string, unknown>).quiz_questions)
        ? ((data as Record<string, unknown>).quiz_questions as QuizQuestionRecord[])
        : [];

      const questions = questionsRaw
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((q) => ({
          ...q,
          correct_options: includeCorrectAnswers ? q.correct_options : [],
        }));

      return {
        id: String(data.id),
        course_id: String(data.course_id),
        module_id: (data.module_id as string | null) ?? null,
        lesson_id: (data.lesson_id as string | null) ?? null,
        scope: data.scope as "lesson" | "module" | "studio",
        title: String(data.title),
        description: String(data.description || ""),
        passing_score: Number(data.passing_score || 70),
        allow_retake: Boolean(data.allow_retake),
        is_required: Boolean(data.is_required),
        questions,
      };
    }
  }

  const fallback = FALLBACK_QUIZZES.find((q) => q.id === quizId);
  if (!fallback) return null;
  return {
    ...fallback,
    questions: fallback.questions.map((q) => ({
      ...q,
      correct_options: includeCorrectAnswers ? q.correct_options : [],
    })),
  };
}

export async function getStudentStudioData(userId: string) {
  const admin = createSupabaseAdminClient();
  const [catalog, favRes, histRes] = await Promise.all([
    getCachedStudioCatalog(),
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin.from("student_favorites").select("item_type, item_id").eq("user_id", userId)
      : Promise.resolve({ data: null, error: null }),
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin
          .from("practice_history")
          .select("id, studio_section, item_type, item_id, title, musical_key, duration_seconds, score, practiced_at")
          .eq("user_id", userId)
          .order("practiced_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: null, error: null }),
  ]);

  const favorites = !favRes.error && favRes.data ? (favRes.data as Array<{ item_type: string; item_id: string }>) : [];
  const history = !histRes.error && histRes.data
    ? (histRes.data as Array<{
        id: string;
        studio_section: string;
        item_type: string;
        item_id: string;
        title: string;
        musical_key: string | null;
        duration_seconds: number;
        score: number | null;
        practiced_at: string;
      }>)
    : [];

  return { ...catalog, favorites, history };
}

export async function getStudentSettingsAndNotifications(userId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin || userId === LOCAL_TEST_USER_ID) {
    return {
      settings: DEFAULT_STUDENT_SETTINGS,
      notifications: [
        {
          id: "welcome-108",
          title: "Welcome to 108 Harmonium Course",
          body: "Begin with Module 01: The Awakening of Sound or explore Om Gan Ganapataye in Practice Studio.",
          category: "course",
          href: "/student/courses/recorded-bhakti-foundation/lessons/1.1",
          is_read: false,
          created_at: new Date().toISOString(),
        },
      ],
    };
  }

  const [setRes, notifRes] = await Promise.all([
    admin.from("student_settings").select("*").eq("user_id", userId).maybeSingle(),
    admin.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
  ]);

  const settings = (!setRes.error && setRes.data
    ? {
        theme: (setRes.data.theme as "light" | "dark" | "system") || "light",
        learning_reminders: Boolean(setRes.data.learning_reminders),
        course_updates: Boolean(setRes.data.course_updates),
        account_notifications: Boolean(setRes.data.account_notifications),
        email_notifications: Boolean(setRes.data.email_notifications),
        marketing_consent: Boolean(setRes.data.marketing_consent),
        deletion_requested_at: (setRes.data.deletion_requested_at as string | null) ?? null,
      }
    : DEFAULT_STUDENT_SETTINGS) satisfies StudentSettingsRecord;

  const notifications = !notifRes.error && notifRes.data ? notifRes.data : [];

  return { settings, notifications };
}
