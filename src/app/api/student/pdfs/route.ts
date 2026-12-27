import { LEVEL_1_ID } from "@/lib/coursePricing";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getAvailableLevel1Pdfs } from "@/lib/student/level1PdfFiles";

/** Which Level 1 PDFs this student can open now. */
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const enrolled = auth.ctx.isEnrolledInCourse(LEVEL_1_ID);
  return jsonWithDeviceCookie(auth.ctx, { enrolled, available: enrolled ? await getAvailableLevel1Pdfs() : [] });
}
