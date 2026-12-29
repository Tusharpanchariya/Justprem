import { BOOK_ID, LEVEL_1_ID } from "@/lib/coursePricing";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { backToCourse, openedAsPage, pdfFromMemory, pdfFromStorage } from "@/lib/student/courseFile";
import { getLevel1PdfLink, readWeeklyPdf } from "@/lib/student/level1PdfFiles";
import { LEVEL_1_PDFS, mayDownloadPdf, mayOpenLevel1Pdf } from "@/lib/student/level1Pdfs";

/** A whole book is almost 50 MB, and a slow phone needs a few minutes for it. */
export const maxDuration = 300;

/**
 * A Level 1 PDF for the reader in the course, only for a signed-in student who bought the course, or the book for its two covers.
 * Only the Level One book may also be downloaded, with `?download`.
 * The reader asks for small ranges, so a large book does not have to load as a whole on a phone.
 */
export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  const pdf = LEVEL_1_PDFS.find((item) => item.key === key);
  const saveAs = pdf && mayDownloadPdf(key) && new URL(request.url).searchParams.has("download") ? pdf.fileName : undefined;
  if (!saveAs && openedAsPage(request)) return backToCourse(`/student/resources${pdf ? `?pdf=${encodeURIComponent(key)}` : ""}`);

  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const owns = { course: auth.ctx.isEnrolledInCourse(LEVEL_1_ID), book: auth.ctx.isEnrolledInCourse(BOOK_ID) };
  if (!mayOpenLevel1Pdf(key, owns)) {
    return Response.json({ error: "This PDF is not part of what you have bought.", code: "ENROLLMENT_REQUIRED" }, { status: 403 });
  }
  const weekly = pdf && (await readWeeklyPdf(pdf.key));
  if (weekly) return pdfFromMemory(weekly);
  const link = pdf && (await getLevel1PdfLink(pdf.key));
  if (!link) return Response.json({ error: "This PDF is not available yet." }, { status: 404 });
  return pdfFromStorage(request, link, saveAs);
}
