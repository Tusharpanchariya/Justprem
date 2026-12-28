import { escapeHtml } from "@/lib/escapeHtml";
import type { MailAttachment, TransactionalMessage } from "@/lib/mailer";
import { TEAM_EMAIL } from "@/lib/teamEmail";

type AcademyMail = {
  to: string;
  subject: string;
  heading: string;
  /** Plain text. Each entry is one paragraph, and line breaks inside it stay. */
  paragraphs: string[];
  secondaryButton?: { label: string; url: string };
  button?: { label: string; url: string };
  /** Smaller lines under the button. */
  after?: string[];
  replyTo?: string;
  attachments?: MailAttachment[];
  /** Emails to the team end without the greeting. */
  signed?: boolean;
};

/** One look for every email of the academy, in HTML and as plain text. */
export function academyMail({ to, subject, heading, paragraphs, button, secondaryButton, after = [], replyTo = TEAM_EMAIL, attachments, signed = true }: AcademyMail): TransactionalMessage {
  const line = (text: string, style: string) => `<p style="${style};white-space:pre-line">${escapeHtml(text)}</p>`;
  const buttons = [button, secondaryButton].filter(item => item !== undefined);
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f7f5ef">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e5e8e2;font-family:Arial,Helvetica,sans-serif;color:#252B28">
<tr><td style="background:#243A33;padding:26px 30px;color:#F7F7F3">
<p style="margin:0 0 6px;font-size:13px;color:#efd09a">JustPrem Academy</p>
<h1 style="margin:0;font-family:Georgia,serif;font-size:26px;font-weight:normal;line-height:1.25">${escapeHtml(heading)}</h1>
</td></tr>
<tr><td style="padding:28px 30px;font-size:16px;line-height:1.7">
${paragraphs.map((text) => line(text, "margin:0 0 16px")).join("\n")}
${buttons.map(button => `<p style="margin:26px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#31594D;color:#ffffff;text-decoration:none;padding:14px 24px;font-size:16px">${escapeHtml(button.label)}</a></p>`).join("")}
${after.map((text) => line(text, "margin:0 0 12px;font-size:14px;color:#5b645e")).join("\n")}
${signed ? `<p style="margin:22px 0 0">With love,<br>your JustPrem family</p>` : ""}
</td></tr></table>
</td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, ...buttons.map(button => `${button.label}: ${button.url}`), ...after, ...(signed ? ["With love,\nyour JustPrem family"] : [])].join("\n\n");
  return { fromName: "JustPrem Academy", to, replyTo, subject, html, text, attachments };
}

/** "Anna Maria" becomes "Anna". Without a name the greeting is "dear friend". */
export const firstNameOf = (fullName?: string | null) => fullName?.trim().split(/\s+/)[0] || "dear friend";
