import { requireStudentApi } from "@/lib/student/apiAuth";
import { backToCourse, openedAsPage, pdfFromStorage } from "@/lib/student/courseFile";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** The PDF the team sent, for the reader in the course and only for the student who asked for it. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (openedAsPage(request)) return backToCourse("/student/library");
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  const { data } = admin && /^[0-9a-f-]{36}$/i.test(id)
    ? await admin.from("chord_requests").select("pdf_path").eq("id", id).eq("user_id", auth.ctx.userId).eq("status", "sent").maybeSingle()
    : { data: null };
  const link = admin && data?.pdf_path && (await admin.storage.from("chord-pdfs").createSignedUrl(data.pdf_path, 120)).data?.signedUrl;
  if (!link) return Response.json({ error: "This PDF could not be found." }, { status: 404 });
  return pdfFromStorage(request, link);
}
