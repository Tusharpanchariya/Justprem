import { escapeHtml } from "@/lib/escapeHtml";
import { PRACTICE_STUDIO_ENABLED } from "@/lib/features";
import {
  resolveAdminEmail,
  resolveResendFromEmail,
  resolveSmtpFromEmail,
  sendTransactionalEmails,
} from "@/lib/mailer";

function fromAddressForProvider() {
  const hasSmtp = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASSWORD?.trim());
  return hasSmtp ? resolveSmtpFromEmail() : resolveResendFromEmail();
}

export async function sendCourseRegistrationConfirmationEmail(params: {
  fullName: string;
  email: string;
  phone?: string | null;
  courseName: string;
  experienceNote?: string | null;
  /** For the next circle of a course: the team writes back personally, nothing is launched. */
  circle?: boolean;
}) {
  const adminEmail = resolveAdminEmail();
  const fromEmail = fromAddressForProvider();
  const safeName = escapeHtml(params.fullName);
  const safeCourse = escapeHtml(params.courseName);
  const safeNote = params.experienceNote ? escapeHtml(params.experienceNote) : "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://justpremstore.shop").replace(/\/+$/, "");

  const studentHtml = `<!doctype html><html><body style="margin:0;padding:0;background:#f7f5ef;font-family:Arial,Helvetica,sans-serif;color:#2f3330">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:32px 16px">
  <table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e5e8e2">
    <tr><td style="background:#243A33;padding:26px 32px;color:#F7F7F3">
      <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#efd09a">JustPrem Academy</p>
      <h1 style="margin:0;font-family:Georgia,serif;font-size:26px;font-weight:normal;line-height:1.2">${params.circle ? "We have your name." : "You are on the course launch list."}</h1>
    </td></tr>
    <tr><td style="padding:28px 32px;font-size:15px;line-height:1.7;color:#252B28">
      <p style="margin:0 0 16px">Dear ${safeName},</p>
      <p style="margin:0 0 16px">Thank you for registering your interest in <strong>${safeCourse}</strong>. ${params.circle ? "It is not a booking yet, and there is nothing to pay now." : "Your place on our launch notification list is saved."}</p>
      <p style="margin:0 0 18px">${params.circle ? "We will write to you personally about the dates, the free places and paying in installments." : "As soon as the course opens for enrollment, we will send you a personal email with full curriculum access and registration details."}</p>
      ${safeNote ? `<p style="margin:0 0 18px;padding:12px 16px;background:#f4efe5;border-left:3px solid #ad684d;font-size:13px;color:#2f3330"><strong>Your note:</strong> ${safeNote}</p>` : ""}
      ${PRACTICE_STUDIO_ENABLED ? `<p style="margin:24px 0"><a href="${escapeHtml(siteUrl)}/practice-studio" style="display:inline-block;background:#31594D;color:#ffffff;text-decoration:none;padding:12px 22px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase">Explore Practice Studio</a></p>` : ""}
      <p style="margin:0;font-size:13px;color:#6B746E">With love and devotion,<br/>The JustPrem Family · Rishikesh</p>
    </td></tr>
  </table>
  </td></tr></table></body></html>`;

  const studentText = [
    `Dear ${params.fullName},`,
    "",
    ...(params.circle
      ? [`Thank you for your interest in ${params.courseName}. It is not a booking yet, and there is nothing to pay now.`, "We will write to you personally about the dates, the free places and paying in installments."]
      : [`Thank you for registering for ${params.courseName}. You are now on the JustPrem Academy launch notification list.`, "We will email you as soon as the course launches and enrollment opens."]),
    "",
    ...(PRACTICE_STUDIO_ENABLED ? [`Practice Studio: ${siteUrl}/practice-studio`, ""] : []),
    "With love and devotion,",
    "The JustPrem Family",
  ].join("\n");

  const adminHtml = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#252B28">
    <h2 style="font-family:Georgia,serif;color:#243A33">New Harmonium Course Registration</h2>
    <p><strong>Course:</strong> ${safeCourse}</p>
    <p><strong>Name:</strong> ${safeName}</p>
    <p><strong>Email:</strong> ${escapeHtml(params.email)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(params.phone || "—")}</p>
    ${safeNote ? `<p><strong>Experience Note:</strong> ${safeNote}</p>` : ""}
    <p><a href="${escapeHtml(siteUrl)}/admin/course-launch">Manage &amp; Notify Launch List</a></p>
  </body></html>`;

  const adminText = [
    "New Harmonium Course Launch Registration",
    `Course: ${params.courseName}`,
    `Name: ${params.fullName}`,
    `Email: ${params.email}`,
    `Phone: ${params.phone || "—"}`,
    params.experienceNote ? `Note: ${params.experienceNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return sendTransactionalEmails([
    {
      fromName: "JustPrem Academy",
      fromEmail,
      to: params.email,
      replyTo: adminEmail,
      subject: params.circle ? `We have your name: ${params.courseName}` : `You’re registered: ${params.courseName}`,
      html: studentHtml,
      text: studentText,
    },
    {
      fromName: "JustPrem Academy",
      fromEmail,
      to: adminEmail,
      replyTo: params.email,
      subject: params.circle ? `Someone asks for a place: ${params.fullName}, ${params.courseName}`.replace(/[\r\n]+/g, " ") : `New Course Launch Registration: ${params.fullName}`,
      html: adminHtml,
      text: adminText,
    },
  ]);
}

export async function sendCourseLaunchEmail(params: {
  fullName: string;
  email: string;
  courseName: string;
  subject: string;
  headline: string;
  message: string;
  courseUrl: string;
}) {
  const adminEmail = resolveAdminEmail();
  const fromEmail = fromAddressForProvider();
  const safeName = escapeHtml(params.fullName || "Friend");
  const safeCourse = escapeHtml(params.courseName);
  const safeHeadline = escapeHtml(params.headline);
  const safeBody = escapeHtml(params.message).replace(/\r?\n/g, "<br/>");
  const safeUrl = escapeHtml(params.courseUrl);

  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f7f5ef;font-family:Arial,Helvetica,sans-serif;color:#2f3330">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:32px 16px">
  <table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e5e8e2">
    <tr><td style="background:#243A33;padding:28px 32px;color:#F7F7F3">
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#efd09a">${safeCourse}</p>
      <h1 style="margin:0;font-family:Georgia,serif;font-size:28px;font-weight:normal;line-height:1.2">${safeHeadline}</h1>
    </td></tr>
    <tr><td style="padding:28px 32px;font-size:15px;line-height:1.75;color:#252B28">
      <p style="margin:0 0 16px">Dear ${safeName},</p>
      <p style="margin:0 0 24px">${safeBody}</p>
      <p style="margin:24px 0"><a href="${safeUrl}" style="display:inline-block;background:#31594D;color:#ffffff;text-decoration:none;padding:14px 26px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;font-weight:bold">Open Course &amp; Enroll</a></p>
      <p style="margin:20px 0 0;font-size:13px;color:#6B746E">If the button above does not work, copy this link into your browser:<br/><a href="${safeUrl}" style="color:#31594D">${safeUrl}</a></p>
      <hr style="border:none;border-top:1px solid #e5e8e2;margin:24px 0"/>
      <p style="margin:0;font-size:13px;color:#6B746E">With love and devotion,<br/>The JustPrem Family · <a href="mailto:${escapeHtml(adminEmail)}" style="color:#31594D">${escapeHtml(adminEmail)}</a></p>
    </td></tr>
  </table>
  </td></tr></table></body></html>`;

  const text = [
    `Dear ${params.fullName || "Friend"},`,
    "",
    params.headline,
    "",
    params.message,
    "",
    `Open course & enroll: ${params.courseUrl}`,
    "",
    "With love and devotion,",
    "The JustPrem Family",
  ].join("\n");

  return sendTransactionalEmails([
    {
      fromName: "JustPrem Academy",
      fromEmail,
      to: params.email,
      replyTo: adminEmail,
      subject: params.subject,
      html,
      text,
    },
  ]);
}
