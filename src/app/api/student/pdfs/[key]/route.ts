import { BOOK_ID, LEVEL_1_ID } from "@/lib/coursePricing";
import { languagesOpenFor } from "@/lib/i18n/access";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { getLevel1PdfLink, getReadingCopy, readWeeklyPdf } from "@/lib/student/level1PdfFiles";
import { LEVEL_1_PDFS, PDF_LANGUAGES, TRANSLATED_PDF_KEYS, mayOpenLevel1Pdf } from "@/lib/student/level1Pdfs";

/** A whole book is almost 50 MB, and a slow phone needs a few minutes for it. */
export const maxDuration = 300;

/**
 * A Level 1 PDF, only for a signed-in student who bought the course, or the book for its two covers. The address itself opens nothing for others.
 * The viewer asks for small ranges, so a large book does not have to load as a whole on a phone.
 */
export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;

  const { key } = await context.params;
  const query = new URL(request.url).searchParams;
  const owns = { course: auth.ctx.isEnrolledInCourse(LEVEL_1_ID), book: auth.ctx.isEnrolledInCourse(BOOK_ID) };
  if (!mayOpenLevel1Pdf(key, owns)) {
    return Response.json({ error: "This PDF is not part of what you have bought.", code: "ENROLLMENT_REQUIRED" }, { status: 403 });
  }
  const pdf = LEVEL_1_PDFS.find((item) => item.key === key);
  const asked = query.get("lang");
  const language = asked && languagesOpenFor(auth.ctx.enrolledCourseIds) && TRANSLATED_PDF_KEYS.includes(key) ? PDF_LANGUAGES.find((item) => item.id === asked) : undefined;
  if (asked && !language) return Response.json({ error: "This PDF is not available in this language." }, { status: 404 });
  if (query.has("link")) {
    const copy = pdf && languagesOpenFor(auth.ctx.enrolledCourseIds) ? await getReadingCopy(pdf.key, language?.id) : null;
    return Response.json({ copy }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const weekly = pdf && (await readWeeklyPdf(pdf.key));
  if (weekly) {
    return new Response(new Uint8Array(weekly), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(weekly.length),
        "Content-Disposition": `${query.has("download") ? "attachment" : "inline"}; filename="${pdf.fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const link = pdf && (await getLevel1PdfLink(pdf.key, language?.id));
  if (!link) return Response.json({ error: "This PDF is not available yet." }, { status: 404 });

  const range = request.headers.get("range");
  const file = await fetch(link, { headers: range ? { Range: range } : {}, cache: "no-store", signal: request.signal });
  if (file.status === 416) return new Response(null, { status: 416 });
  if (!file.ok || !file.body) return Response.json({ error: "This PDF could not be opened. Please try again." }, { status: 502 });

  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": `${query.has("download") ? "attachment" : "inline"}; filename="${language ? pdf.fileName.replace(/\.pdf$/, ` - ${language.fileName}.pdf`) : pdf.fileName}"`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-length", "content-range"]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(file.body, { status: file.status, headers });
}
