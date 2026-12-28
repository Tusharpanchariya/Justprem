import { renderCertificate } from "@/lib/academy/certificate";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LEVEL_1_ID } from "@/lib/coursePricing";
export async function GET(request: Request) {
  const auth = await requireStudentApi(request, { requireCourseId: LEVEL_1_ID });
  if (!auth.ok) return auth.response;
  const cert = await createSupabaseAdminClient()
    ?.from("student_certificates")
    .select("student_name,issued_on,note,name_confirmed_at")
    .eq("user_id", auth.ctx.userId)
    .eq("course_id", LEVEL_1_ID)
    .single();
  if (!cert?.data?.name_confirmed_at) return new Response("Confirm your name in My Progress.", { status: 403 });
  return new Response(new Uint8Array(await renderCertificate(cert.data)), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=Awakening.pdf",
    },
  });
}
