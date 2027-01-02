import { requireStudentApi } from "@/lib/student/apiAuth";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { lessonVideoFile } from "@/lib/student/level1Pdfs";
import { isLevel2Lesson, isLevel2Team, lessonsOpenFor, level2VideoFile } from "@/lib/student/level2Lessons";
import { getCourseCurriculumData } from "@/lib/student/studentRepository";
import { voicesOpenFor, voicesOpenForVisitor } from "@/lib/i18n/access";
import { isReadyIn } from "@/lib/i18n/lessonMedia";
import { voiceFor, voiceId } from "@/lib/i18n/voices";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Everyone may hear the first lesson in every language. */
const FREE_LESSON = "1.1";
const LEVEL_1 = "recorded-bhakti-foundation";
const NO_STORE = { "Cache-Control": "no-store" };
const failed = (status: number) => new Response("The video could not be opened", { status, headers: NO_STORE });

/**
 * A short-lived private link for one lesson file, for example "01.02".
 * The storage function checks the student's own sign-in and enrolment; only lesson 01.01 opens without a token.
 */
async function getLessonLink(file: string, accessToken?: string): Promise<string | Response> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/lesson-video?id=${encodeURIComponent(file)}`,
      {
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    const { src } = (await response.json()) as { src?: string };
    return response.ok && src ? src : failed(response.ok ? 503 : response.status);
  } catch {
    return failed(503);
  }
}

/** The first lesson, open for everyone, in the language of the page when it is there and in English when it is not. */
export async function redirectToFreeLesson(language?: string | null) {
  const file = lessonVideoFile(FREE_LESSON);
  const voice = isReadyIn(FREE_LESSON, language) && (await voicesOpenForVisitor()) ? voiceFor(language) : null;
  let link = voice ? await getLessonLink(`${file}.${voice}`) : failed(404);
  if (typeof link !== "string") link = await getLessonLink(file);
  return typeof link === "string" ? new Response(null, { status: 302, headers: { ...NO_STORE, Location: link } }) : link;
}

/** The private link of a lesson for the signed-in student, or the response that refuses it. */
export async function getStudentLessonLink(request: Request, lessonId: string, language?: string | null) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;

  const courseId = isLevel2Lesson(lessonId) ? LEVEL_2_ID : LEVEL_1;
  const { lessons, openLessons } = await getCourseCurriculumData(courseId, auth.ctx.userId, isLevel2Team(auth.ctx, courseId));
  const lesson = lessons.find((item) => item.id === lessonId);
  if (!lesson) return new Response("Lesson not found", { status: 404 });
  if (!lesson.is_preview && !lessonsOpenFor(auth.ctx, courseId)) {
    return new Response("This lesson opens with the course", { status: 403 });
  }
  if (!lesson.is_preview && !openLessons.has(lesson.id)) return new Response("This lesson is not open yet", { status: 403 });

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const file = level2VideoFile(lesson.id) ?? lessonVideoFile(lesson.id);
  // Other languages are stored beside the English file, as 01.02.es.mp4, and are bought apart from the course.
  // Without them the lesson plays in English, with subtitles. The storage function checks the purchase again.
  const voice = isReadyIn(lesson.id, language) && voicesOpenFor(auth.ctx.enrolledCourseIds) ? voiceFor(language) : null;
  const mayHear = voice && (lesson.id === FREE_LESSON || auth.ctx.isEnrolledInCourse(voiceId(voice)));
  let link = mayHear ? await getLessonLink(`${file}.${voice}`, token) : failed(404);
  if (typeof link !== "string") link = await getLessonLink(file, token);
  return typeof link === "string" ? { link, lesson, userId: auth.ctx.userId } : link;
}
