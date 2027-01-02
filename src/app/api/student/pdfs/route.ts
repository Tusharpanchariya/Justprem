import { BOOK_ID, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { lessonsOpenFor } from "@/lib/student/level2Lessons";
import { languagesOpenFor } from "@/lib/i18n/access";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getAvailableLevel1Pdfs, getLevel1PdfLanguages } from "@/lib/student/level1PdfFiles";
import { mayOpenLevel1Pdf } from "@/lib/student/level1Pdfs";
import { getCachedCourseCatalog } from "@/lib/student/studentRepository";

/** Which PDFs this student can open now. */
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;
  const enrolled = ctx.isEnrolledInCourse(LEVEL_1_ID);
  const ownsBook = ctx.isEnrolledInCourse(BOOK_ID);
  const hasLevel2 = ctx.isEnrolledInCourse(LEVEL_2_ID);

  const [files, languages, level2] = await Promise.all([
    enrolled || ownsBook ? getAvailableLevel1Pdfs() : [],
    enrolled && languagesOpenFor(ctx.enrolledCourseIds) ? getLevel1PdfLanguages() : {},
    hasLevel2 && lessonsOpenFor(ctx, LEVEL_2_ID) ? getCachedCourseCatalog(LEVEL_2_ID) : null,
  ]);
  return jsonWithDeviceCookie(ctx, {
    enrolled,
    ownsBook,
    hasLevel2,
    available: files.filter((key) => mayOpenLevel1Pdf(key, { course: enrolled, book: ownsBook })),
    languages,
    level2: [...(level2?.moduleResources ?? []), ...(level2?.lessonResources ?? [])].map(({ id, title, scope, module_id, lesson_id }) => ({ id, title, scope, moduleId: module_id, lessonId: lesson_id })),
  });
}
