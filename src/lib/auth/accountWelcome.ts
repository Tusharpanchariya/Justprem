import { firstNameOf } from "@/lib/academyMail";
import { escapeHtml } from "@/lib/escapeHtml";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { TEAM_EMAIL } from "@/lib/teamEmail";

/** Account setup is distinct from a paid enrollment. The existing notification
 * primary key also serializes concurrent first-password submissions. */
export async function welcomeRegisteredStudent(
  userId: string,
  email: string,
  name?: string,
) {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error("Account notifications require a server client.");
  const title = "Your JustPrem account is ready";
  const body =
    "You can now sign in with your email and password and open your student area.";
  const { error } = await admin.from("notifications").insert({
    id: userId,
    user_id: userId,
    title,
    body,
    category: "account",
    href: "/student",
  });
  if (error?.code === "23505") return;
  if (error) throw new Error("Account notification could not be recorded.");

  const greeting = "Welcome, " + firstNameOf(name).replace(/[\r\n]/g, " ");
  const base = siteUrl();
  const footer =
    "If anything does not open, just reply to this email and we will help you.";
  const result = await sendTransactionalEmails([
    {
      to: email,
      fromName: "JustPrem",
      replyTo: TEAM_EMAIL,
      subject: title,
      text: [
        greeting,
        body,
        "Your login is " + email,
        base + "/student",
        footer,
        "With love,\nShoorasena Das and the JustPrem family",
      ].join("\n\n"),
      html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#efece4;padding:24px 12px">
<table role="presentation" align="center" width="100%" style="max-width:560px;background:#fdfcf9" cellspacing="0" cellpadding="0">
<tr><td align="center" style="padding:28px"><img src="${escapeHtml(base)}/email/academy/logo.png" alt="JustPrem" width="54"></td></tr>
<tr><td style="padding:0 32px 32px;font:17px/1.6 Georgia,serif;color:#2f3432">
<h1 style="font-size:30px;font-weight:normal">${escapeHtml(greeting)}</h1>
<p>${body}</p><p>Your login is <strong style="word-break:break-all">${escapeHtml(email)}</strong>.</p>
<p align="center"><a href="${escapeHtml(base)}/student" style="display:inline-block;padding:16px 24px;background:#5a7262;color:white;text-decoration:none;font:16px Arial,sans-serif">Open my student area</a></p>
<p>${footer}</p>With love,<br>Shoorasena Das and the JustPrem family</td></tr></table></body></html>`,
    },
  ]);
  if (!result.ok)
    throw new Error("Account welcome email could not be delivered.");
}
