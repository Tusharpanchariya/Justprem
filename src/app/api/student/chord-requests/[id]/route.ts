import { NextResponse } from "next/server";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** The PDF the team sent, only for the student who asked for it. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  const { data } = admin && /^[0-9a-f-]{36}$/i.test(id)
    ? await admin.from("chord_requests").select("pdf_path,pdf_name").eq("id", id).eq("user_id", auth.ctx.userId).eq("status", "sent").maybeSingle()
    : { data: null };
  const link = admin && data?.pdf_path && (await admin.storage.from("chord-pdfs").createSignedUrl(data.pdf_path, 120, { download: data.pdf_name || "Chords.pdf" })).data?.signedUrl;
  if (!link) return NextResponse.json({ error: "This PDF could not be found." }, { status: 404 });
  return NextResponse.redirect(link, { headers: { "Cache-Control": "private, no-store" } });
}
