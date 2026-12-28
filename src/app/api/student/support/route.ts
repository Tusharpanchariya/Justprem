import { TEAM_EMAIL } from "@/lib/teamEmail";
import { sendTransactionalEmails } from "@/lib/mailer";
import { escapeHtml } from "@/lib/escapeHtml";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const messageSchema = z.object({ message: z.string().trim().min(5).max(3000) });

/** Sends a student's question to the team's desk, where it becomes a ticket under Courses, Support. */
export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please write a few words, up to 3,000 letters." }, { status: 400 });
  }
  if (ctx.userId === LOCAL_TEST_USER_ID) return jsonWithDeviceCookie(ctx, { success: true, mode: ctx.mode });

  if (!checkRateLimit(`support:${ctx.userId}`, 5, 3_600_000).allowed) {
    return NextResponse.json({ error: "We have your messages. Please give us a little time to answer." }, { status: 429 });
  }

  // Only the team can read this table.
  const saved = await createSupabaseAdminClient()?.from("form_submissions").insert({
    form: "This form",
    page: "/student/help",
    fields: { "c-name": ctx.profile.fullName, "c-email": ctx.profile.email, "c-text": parsed.data.message },
  });
  if (!saved || saved.error) {
    console.error("Student support message was not saved:", saved?.error);
    return NextResponse.json({ error: "Your message was not sent. Please try again." }, { status: 500 });
  }
  // The ticket is safe already, so a slow or failing mail server never loses the message.
  after(async () => {
    const mail = await sendTransactionalEmails([
      {
        fromName: "JustPrem Academy",
        to: TEAM_EMAIL,
        replyTo: ctx.profile.email,
        subject: `Student support: ${ctx.profile.fullName}`,
        text: `${ctx.profile.fullName} (${ctx.profile.email}) wrote:\n\n${parsed.data.message}`,
        html: `<p><strong>${escapeHtml(ctx.profile.fullName)}</strong> (${escapeHtml(ctx.profile.email)}) wrote:</p><p style="white-space:pre-line">${escapeHtml(parsed.data.message)}</p>`,
      },
    ]);
    if (!mail.ok) console.error("Student support email was not sent:", mail.errors);
  });
  return jsonWithDeviceCookie(ctx, { success: true });
}
