import { NextResponse } from "next/server";
import { z } from "zod";
import { academyMail, firstNameOf } from "@/lib/academyMail";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { signedUpload, uploadedFile } from "@/lib/storage/signedUpload";
import { studentPeople } from "@/lib/student/studentPeople";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const BUCKET = "chord-pdfs";
/** Larger files are opened from My Library instead of being attached. */
const MAX_ATTACHMENT = 8 * 1024 * 1024;

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), id: z.uuid(), status: z.enum(["new", "working"]) }),
  z.object({ action: z.literal("upload"), id: z.uuid() }),
  z.object({ action: z.literal("send"), id: z.uuid(), path: z.string().max(200), fileName: z.string().trim().min(1).max(160) }),
]);

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const { data, error } = await admin.from("chord_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) return NextResponse.json({ error: "The requests could not be loaded. Has the new SQL file been run?" }, { status: 503 });
  const people = await studentPeople(admin, data.map((row) => row.user_id));
  return NextResponse.json({ requests: data.map((row) => ({ ...row, student: people.get(row.user_id) ?? { name: "Student", email: "" } })) });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "This change is not complete." }, { status: 400 });
  const action = parsed.data;

  const { data: row } = await admin.from("chord_requests").select("id,user_id,title,is_playlist").eq("id", action.id).maybeSingle();
  if (!row) return NextResponse.json({ error: "This request no longer exists." }, { status: 404 });

  if (action.action === "status") {
    const { error } = await admin.from("chord_requests").update({ status: action.status }).eq("id", row.id);
    return error ? NextResponse.json({ error: "The status was not saved." }, { status: 500 }) : NextResponse.json({ ok: true });
  }
  if (action.action === "upload") {
    const upload = await signedUpload(admin, BUCKET, `${row.id}/${crypto.randomUUID()}.pdf`);
    return upload ? NextResponse.json(upload) : NextResponse.json({ error: "The PDF could not be uploaded. Please try again." }, { status: 502 });
  }

  if (!action.path.startsWith(`${row.id}/`)) return NextResponse.json({ error: "This file belongs to another request." }, { status: 400 });
  const file = await uploadedFile(admin, BUCKET, action.path);
  if (!file) return NextResponse.json({ error: "The PDF has not arrived. Please upload it again." }, { status: 400 });
  const { data: blob } = file.size <= MAX_ATTACHMENT ? await admin.storage.from(BUCKET).download(action.path) : { data: null };
  const content = blob ? Buffer.from(await blob.arrayBuffer()) : null;
  if (content && content.subarray(0, 5).toString() !== "%PDF-") return NextResponse.json({ error: "This file is not a PDF." }, { status: 400 });
  const fileName = action.fileName.replace(/[\r\n"\\/]/g, " ");

  const { error } = await admin.from("chord_requests").update({ status: "sent", pdf_path: action.path, pdf_name: fileName, sent_at: new Date().toISOString() }).eq("id", row.id);
  if (error) return NextResponse.json({ error: "The PDF was not saved. Please try again." }, { status: 500 });

  const person = (await studentPeople(admin, [row.user_id])).get(row.user_id);
  const mail = person?.email
    ? await sendTransactionalEmails([
        academyMail({
          to: person.email,
          subject: `Your chords: ${row.title}`,
          heading: `Dear ${firstNameOf(person.name)}`,
          paragraphs: [`The chords for ${row.is_playlist ? `your playlist ${row.title}` : row.title} are ready.`, content ? "You find the PDF in this email, and also in your My Library." : "You find the PDF in your My Library."],
          button: { label: "Open My Library", url: `${siteUrl()}/student/library` },
          attachments: content ? [{ filename: fileName, content, contentType: "application/pdf" }] : undefined,
        }),
      ])
    : null;
  return NextResponse.json({ notice: mail?.ok ? "Sent. The student has the email and the PDF." : "The PDF is in the student's library, but the email could not be sent." });
}
