import PDFDocument from "pdfkit";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { lessons } from "@/lib/academy/path";
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const db = createSupabaseAdminClient();
  if (!db || auth.ctx.mode === "local_preview") return new Response("Sign in to download.", { status: 503 });
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  const chunks: Buffer[] = [];
  const complete = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (b) => chunks.push(b));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.font("src/assets/certificate/text.ttf").fontSize(23).text("My Notebook").moveDown();
  for (let i = 0; ; i += 250) {
    const { data, error } = await db
      .from("student_notes")
      .select("lesson_id,body,video_seconds")
      .eq("user_id", auth.ctx.userId)
      .order("created_at")
      .order("id")
      .range(i, i + 249);
    if (error) return new Response("Download unavailable.", { status: 503 });
    for (const n of data) {
      const l = lessons.find((l) => l.id === n.lesson_id);
      doc
        .fillColor("#31594D")
        .fontSize(15)
        .text(
          (l?.label ?? "Free page") +
            (n.video_seconds === null
              ? ""
              : " · " + Math.floor(n.video_seconds / 60) + ":" + String(n.video_seconds % 60).padStart(2, "0")),
        )
        .moveDown(0.4);
      doc.fillColor("#252B28").fontSize(12).text(n.body).moveDown();
    }
    if (data.length < 250) break;
  }
  doc.end();
  return new Response(new Uint8Array(await complete), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=notebook.pdf",
      "Cache-Control": "private, no-store",
    },
  });
}
