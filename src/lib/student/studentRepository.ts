
import { isThemeColour, type ThemeColour } from "@/lib/student/themeColours";
import { COURSE_CATALOG_TAG, STUDIO_CATALOG_TAG } from "@/lib/cacheTags";
import { getCourseSettings } from "@/lib/academySettings";
import { COURSES, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID } from "@/lib/coursePricing";
import { lessonsWithQuizToDo, openLessonIds } from "@/lib/student/lessonOrder";
import { unstable_cache } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  COURSE_108_RECORD,
  FALLBACK_CHORDS,
  FALLBACK_EXERCISES,
  FALLBACK_LESSON_RESOURCES,
  FALLBACK_LESSONS,
  FALLBACK_MODULE_RESOURCES,
  FALLBACK_MODULES,
  FALLBACK_PROGRESSIONS,
  FALLBACK_QUIZZES,
  FALLBACK_RAGAS,
  FALLBACK_SCALES,
  withLevel1ModuleNames,
  withLevel1Names,
  type CourseModuleRecord,
  type CourseRecord,
  type CourseVideoAssetRecord,
  type KirtanRecord,
  type LessonRecord,
  type QuizQuestionRecord,
  type QuizRecord,
  type ResourceRecord,
} from "@/lib/student/catalogData";
import { LEVEL_1_KIRTAN_RECORDS } from "@/lib/student/level1KirtanRecords";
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
  colour: ThemeColour;
  learning_reminders: boolean;
  course_updates: boolean;
  account_notifications: boolean;
  email_notifications: boolean;
  marketing_consent: boolean;
  deletion_requested_at: string | null;
};

export const DEFAULT_STUDENT_SETTINGS: StudentSettingsRecord = {
  theme: "light",
  colour: "sage",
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

    // Only Level 1 lives in the code. Another course shows what the database has, never the lessons of Level 1.
    if (courseId !== LEVEL_1_ID) {
      modules = [];
      lessons = [];
      moduleResources = [];
      lessonResources = [];
      quizzes = [];
    }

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
      admin.from("quizzes").select("id, course_id, module_id, lesson_id, scope, title, description, passing_score, allow_retake, is_required, created_at, quiz_questions(id)").eq("course_id", courseId).eq("is_published", true),
    ]);

    if (isMissingSchemaError(courseRes.error) || isMissingSchemaError(modRes.error) || isMissingSchemaError(lessonRes.error)) {
      dbMigrated = false;
    } else {
      // The name lives in the code, so the student area always matches the course page.
      if (courseRes.data) course = { ...(courseRes.data as CourseRecord), title: COURSES[courseId]?.name ?? courseRes.data.title };
      if (modRes.data?.length) modules = withLevel1ModuleNames(modRes.data as CourseModuleRecord[]);
      if (lessonRes.data?.length) lessons = withLevel1Names(lessonRes.data as LessonRecord[]);
      // Level 2 also has a module that only holds its kirtans, for the kirtan guide. A module without lessons is not shown.
      if (courseId !== LEVEL_1_ID) modules = modules.filter((mod) => lessons.some((lesson) => lesson.module_id === mod.id));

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
          created_at: q.created_at ? String(q.created_at) : null,
          questionCount: Array.isArray(q.quiz_questions) ? q.quiz_questions.length : 0,
        }));
        const place = new Map(lessons.map((lesson, index) => [lesson.id, index]));
        // The quiz of a whole module comes after its last lesson, whichever lesson it is linked to.
        const moduleEnd = new Map(lessons.map((lesson, index) => [lesson.module_id, index]));
        const position = (quiz: { scope: string; module_id?: string | null; lesson_id?: string | null }) =>
          (quiz.scope === "module" ? moduleEnd.get(quiz.module_id ?? "") : undefined) ?? place.get(quiz.lesson_id ?? "") ?? 0;
        quizzes.sort((a, b) => position(a) - position(b) || a.scope.localeCompare(b.scope));
      }
    }

    return { dbMigrated, course, modules, lessons, moduleResources, lessonResources, lessonVideos, quizzes };
  },
  ["jp-course-catalog-v4"],
  { revalidate: 120, tags: [COURSE_CATALOG_TAG] },
);

/** Level 2 kirtans are written in admin. Level 1 lives in the code, exactly as in the book. */
async function getLevel2Kirtans(admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>): Promise<KirtanRecord[]> {
  const { data, error } = await admin
    .from("kirtans")
    .select("id, title, original_key, description, deity_category, sort_order, kirtan_lyrics(line_order, stanza_label, segments)")
    .eq("course_id", LEVEL_2_ID)
    .eq("is_published", true)
    .order("sort_order");
  if (error || !data) return [];
  type Row = { id: string; title: string; original_key: string; description: string; deity_category: string; sort_order: number; kirtan_lyrics: { line_order: number; stanza_label: string; segments: KirtanRecord["lyrics"][number]["segments"] }[] };
  return (data as unknown as Row[]).map((row, index) => {
    const labels: string[] = [];
    return {
      id: row.id, course_id: LEVEL_2_ID, slug: row.id, lesson_id: "", number: String(index + 1), title: row.title, former_title: null,
      glossary: [], level: "Intermediate", deity_category: row.deity_category, original_key: row.original_key, learning_key: row.original_key,
      scale_type: row.original_key.endsWith("m") ? "Minor" : "Major", tempo: "", description: row.description, meaning: "", cover_image: "",
      audio_url: null, bunny_video_id: null, pdf_storage_path: null, pdf_file_name: null, is_public_preview: false, sort_order: row.sort_order,
      lyrics: [...row.kirtan_lyrics].sort((a, b) => a.line_order - b.line_order).map((line) => {
        if (labels.at(-1) !== line.stanza_label) labels.push(line.stanza_label);
        const [label, repeat = ""] = line.stanza_label.split(" · ");
        return { line_order: line.line_order, section: labels.length - 1, stanza_label: label, repeat, segments: line.segments, phonetic_line: "", translation_line: "" };
      }),
    };
  });
}

const getCachedStudioCatalog = unstable_cache(
  async () => {
    const admin = createSupabaseAdminClient();
    let scales = FALLBACK_SCALES;
    let ragas = FALLBACK_RAGAS;
    let chords = FALLBACK_CHORDS;
    let progressions = FALLBACK_PROGRESSIONS;
    let exercises = FALLBACK_EXERCISES;

    if (!admin) {
      return { kirtans: LEVEL_1_KIRTAN_RECORDS, scales, ragas, chords, progressions, exercises };
    }

    const [level2Kirtans, sRes, rRes, cRes, pRes, eRes] = await Promise.all([
      getLevel2Kirtans(admin),
      admin.from("musical_scales").select("*").order("sort_order"),
      admin.from("ragas").select("*").order("sort_order"),
      admin.from("chord_library").select("*").order("sort_order"),
      admin.from("chord_progressions").select("*").order("sort_order"),
      admin.from("practice_exercises").select("*").order("sort_order"),
    ]);

    if (!isMissingSchemaError(sRes.error) && sRes.data?.length) scales = sRes.data as typeof FALLBACK_SCALES;
    if (!isMissingSchemaError(rRes.error) && rRes.data?.length) ragas = rRes.data as typeof FALLBACK_RAGAS;
    if (!isMissingSchemaError(cRes.error) && cRes.data?.length) chords = cRes.data as typeof FALLBACK_CHORDS;
    if (!isMissingSchemaError(pRes.error) && pRes.data?.length) progressions = pRes.data as typeof FALLBACK_PROGRESSIONS;
    if (!isMissingSchemaError(eRes.error) && eRes.data?.length) exercises = eRes.data as typeof FALLBACK_EXERCISES;

    return { kirtans: [...LEVEL_1_KIRTAN_RECORDS, ...level2Kirtans], scales, ragas, chords, progressions, exercises };
  },
  ["jp-studio-catalog-v4"],
  { revalidate: 120, tags: [STUDIO_CATALOG_TAG] },
);

/** The switch for the whole course, and the one for a single student. */
async function areAllLessonsOpen(courseId: string, userId: string) {
  if (userId === LOCAL_TEST_USER_ID) return true;
  const [settings, enrolment] = await Promise.all([
    getCourseSettings(courseId),
    createSupabaseAdminClient()?.from("course_enrollments").select("all_lessons_open").eq("user_id", userId).in("course_id", courseId === LEVEL_2_ID ? [LEVEL_2_ID, LEVEL_2_RECORDED_ID] : [courseId]),
  ]);
  return !settings.lessonsInOrder || Boolean(enrolment?.data?.some((row) => row.all_lessons_open));
}

/** `team`: every lesson is open, to look at all of them without watching one after the other. */
export async function getCourseCurriculumData(courseId: string, userId: string, team = false) {
  const admin = createSupabaseAdminClient();
  const [catalog, allLessonsOpen, progressRes, attemptsRes] = await Promise.all([
    getCachedCourseCatalog(courseId),
    team || areAllLessonsOpen(courseId, userId),
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin
          .from("lesson_progress")
          .select("lesson_id, status, watch_seconds, last_position_seconds, duration_seconds, last_accessed_at, completed_at")
          .eq("user_id", userId)
          .eq("course_id", courseId)
      : Promise.resolve({ data: null, error: null }),
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin.from("quiz_attempts").select("quiz_id").eq("user_id", userId)
      : Promise.resolve({ data: null, error: null }),
  ]);

  const progressList =
    !progressRes.error && progressRes.data ? (progressRes.data as LessonProgressRecord[]) : [];

  const progressMap = new Map(progressList.map((item) => [item.lesson_id, item]));
  // When the answers cannot be read, no lesson is kept closed because of a quiz.
  const quizToDo: ReadonlySet<string> =
    allLessonsOpen || !attemptsRes.data
      ? new Set<string>()
      : lessonsWithQuizToDo(catalog.quizzes, new Set(attemptsRes.data.map((attempt) => String(attempt.quiz_id))), progressMap);
  const openLessons = openLessonIds(
    catalog.lessons.map((lesson) => lesson.id),
    progressMap,
    allLessonsOpen,
    quizToDo,
  );

  return {
    ...catalog,
    progressList,
    openLessons,
    quizToDo,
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
  const [catalog, favRes, histRes, chordRes] = await Promise.all([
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
    admin && userId !== LOCAL_TEST_USER_ID
      ? admin.from("student_chord_positions").select("kirtan_id, positions").eq("user_id", userId)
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

  const chordPositions: Record<string, Record<string, number>> = Object.fromEntries(
    !chordRes.error && chordRes.data
      ? (chordRes.data as Array<{ kirtan_id: string; positions: Record<string, number> }>).map((row) => [row.kirtan_id, row.positions])
      : [],
  );

  return { ...catalog, favorites, history, chordPositions };
}

export async function getStudentSettingsAndNotifications(userId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin || userId === LOCAL_TEST_USER_ID) {
    return {
      settings: DEFAULT_STUDENT_SETTINGS,
      notifications: [
        {
          id: "welcome-108",
          title: "Welcome to Awakening",
          body: "Begin with Module 01: The Awakening of Sound or sing along in the Kirtan Guide.",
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
        colour: isThemeColour(setRes.data.colour) ? setRes.data.colour : "sage",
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
