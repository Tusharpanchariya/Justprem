import { escapeHtml } from "@/lib/escapeHtml";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";
import { Resend } from "resend";
import nodemailer from "nodemailer";

function getSmtpTransport() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD?.trim();
  const port = Number(process.env.SMTP_PORT || 587);

  if (!host || !user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 6_000,
    greetingTimeout: 6_000,
    socketTimeout: 10_000,
  });
}

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey.includes("your_")) return null;
  return new Resend(apiKey);
}

async function deliverMail(params: { to: string; subject: string; html: string; text: string }) {
  const fromAddress = TEAM_EMAIL;
  const replyTo = TEAM_EMAIL;
  const from = `JustPrem <${fromAddress}>`;

  let smtpErrorMessage: string | undefined;
  let resendErrorMessage: string | undefined;

  const smtp = getSmtpTransport();
  if (smtp) {
    try {
      await smtp.sendMail({ from, to: params.to, replyTo, subject: params.subject, html: params.html, text: params.text });
      smtp.close();
      return { sent: true as const, provider: "smtp" as const };
    } catch (smtpError) {
      smtp.close();
      smtpErrorMessage = smtpError instanceof Error ? smtpError.message : "SMTP delivery failed";
      console.error("SMTP auth email failed, checking Resend fallback:", smtpError);
    }
  }

  const resend = getResendClient();
  if (resend) {
    try {
      const result = await resend.emails.send({
        from,
        to: params.to,
        replyTo,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });
      if (!result.error) {
        return { sent: true as const, provider: "resend" as const };
      }
      resendErrorMessage = result.error.message;
      console.error("Resend auth email failed:", result.error);
    } catch (resendError) {
      resendErrorMessage = resendError instanceof Error ? resendError.message : "Resend delivery failed";
      console.error("Resend auth email threw error:", resendError);
    }
  }

  return { sent: false as const, smtpError: smtpErrorMessage, resendError: resendErrorMessage };
}

export async function sendStudentOtpEmail(input: { email: string; fullName: string; otp: string; signIn?: boolean }) {
  const safeName = escapeHtml(input.fullName || (input.signIn ? "" : "Student"));
  const safeOtp = escapeHtml(input.otp);
  const otpDigits = input.otp.trim().length || 6;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#efece4;font-family:Arial,Helvetica,sans-serif;color:#1e241f">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr>
      <td style="padding:32px 16px">
        <table role="presentation" width="560" align="center" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#fdfcf9;border:1px solid #e2d9c8">
          <tr><td align="center" style="padding:24px"><img src="${escapeHtml(siteUrl())}/email/academy/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
          <tr>
            <td style="background:#3f604b;padding:24px 28px;color:#fbf9f4">
              <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#efd09a">JustPrem Academy</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:24px;font-weight:normal">${input.signIn ? "Your Sign-in Code" : "Verify Your Email"}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px">
              <p style="margin:0 0 14px;font-size:15px;line-height:1.6">Namaste${safeName && ` ${safeName}`},</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4a5448">
                ${input.signIn ? "Type this code on the sign-in page and your course opens. You need no password." : `Use the ${otpDigits}-digit verification code below to verify your email and finish setting up your JustPrem student account:`}
              </p>
              <div style="background:#fbf9f4;border:1px solid #d7cbb8;padding:18px;text-align:center;margin:0 0 22px">
                <span style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:4px;color:#1b3023">${safeOtp}</span>
              </div>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#6e756a">
                ${input.signIn ? "Please give this code to nobody. If you did not ask for it, you can ignore this email." : "After entering this code, you will create your password. If you did not request this code, you can safely ignore this email."}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = input.signIn
    ? `Namaste${input.fullName && ` ${input.fullName}`},\n\nYour JustPrem sign-in code is: ${input.otp}\n\nType it on the sign-in page and your course opens. Please give this code to nobody.`
    : `Namaste ${input.fullName || "Student"},\n\nYour JustPrem Academy verification code is: ${input.otp}\n\nEnter this ${otpDigits}-digit code to verify your email and create your password.`;

  return deliverMail({
    to: input.email,
    subject: `${input.otp} is your JustPrem ${input.signIn ? "sign-in" : "Academy verification"} code`,
    html,
    text,
  });
}

export async function sendStudentPasswordResetEmail(input: { email: string; resetUrl: string }) {
  const safeUrl = escapeHtml(input.resetUrl);

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#efece4;font-family:Arial,Helvetica,sans-serif;color:#1e241f">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr>
      <td style="padding:32px 16px">
        <table role="presentation" width="560" align="center" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#fdfcf9;border:1px solid #e2d9c8">
          <tr><td align="center" style="padding:24px"><img src="${escapeHtml(siteUrl())}/email/academy/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
          <tr>
            <td style="background:#3f604b;padding:24px 28px;color:#fbf9f4">
              <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#efd09a">JustPrem Academy</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:24px;font-weight:normal">Reset Your Password</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px">
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#4a5448">
                We received a request to reset the password for your JustPrem student account.
              </p>
              <p style="margin:24px 0">
                <a href="${safeUrl}" style="display:inline-block;background:#3f604b;color:#ffffff;text-decoration:none;padding:12px 24px;font-size:12px;letter-spacing:1.6px;text-transform:uppercase">
                  Reset Password
                </a>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#6e756a">
                If you did not request a password reset, no action is required.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `We received a request to reset your JustPrem Academy password.\n\nOpen this link to choose a new password:\n${input.resetUrl}`;

  return deliverMail({
    to: input.email,
    subject: "Reset your JustPrem Academy password",
    html,
    text,
  });
}

