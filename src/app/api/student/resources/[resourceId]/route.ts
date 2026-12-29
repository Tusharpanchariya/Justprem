import { requireStudentApi } from "@/lib/student/apiAuth";
import { backToCourse, openedAsPage, pdfFromStorage } from "@/lib/student/courseFile";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { COURSE_MATERIALS_BUCKET, getSignedDownloadTtlSeconds } from "@/lib/storage/courseMaterials";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** A PDF the team added in the admin, for the reader in the course. Only for students of the course it belongs to. */
export async function GET(request: Request, context: { params: Promise<{ resourceId: string }> }) {
  if (openedAsPage(request)) return backToCourse("/student/resources");
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;
  const { resourceId } = await context.params;

  const admin = createSupabaseAdminClient();
  if (!admin) return Response.json({ error: "The PDFs are not available right now." }, { status: 503 });

  // The older table is read only when the PDF is not in the present one.
  const find = async (table: "course_resources" | "lesson_resources") =>
    (await admin.from(table).select("*").eq("id", resourceId).eq("is_published", true).maybeSingle()).data as Record<string, unknown> | null;
  const row = (await find("course_resources")) ?? (await find("lesson_resources"));
  if (!row?.storage_path) return Response.json({ error: "This PDF could not be found." }, { status: 404 });
  if (!ctx.isEnrolledInCourse(String(row.course_id))) {
    return Response.json({ error: "This PDF opens with the course.", code: "ENROLLMENT_REQUIRED" }, { status: 403 });
  }

  const { data: signed } = await admin.storage
    .from(String(row.storage_bucket || COURSE_MATERIALS_BUCKET))
    .createSignedUrl(String(row.storage_path), getSignedDownloadTtlSeconds());
  if (!signed?.signedUrl) return Response.json({ error: "This PDF is not available yet." }, { status: 404 });

  // The reader's first request has no range, so each opening is written down once.
  if (!request.headers.has("range") && ctx.userId !== LOCAL_TEST_USER_ID) {
    await admin.from("resource_download_logs").insert({
      user_id: ctx.userId,
      resource_scope: row.lesson_id ? "lesson" : "module",
      resource_id: resourceId,
    });
  }
  return pdfFromStorage(request, signed.signedUrl);
}
