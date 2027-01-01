import { firstNameOf } from "@/lib/academyMail";
import { escapeHtml } from "@/lib/escapeHtml";
import type { MailAttachment, TransactionalMessage } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";

type PhotoMail = {
  to: string;
  subject: string;
  heading: string;
  /** Plain text, one paragraph each. */
  paragraphs: string[];
  button?: { label: string; url: string };
  rows: [string, string][];
  after: string[];
  attachments?: MailAttachment[];
};

/** The look of the welcome email, for the emails around a payment. */
function photoMail({ to, subject, heading, paragraphs, button, rows, after, attachments }: PhotoMail): TransactionalMessage {
  const pictures = `${escapeHtml(siteUrl())}/email/academy`;
  const words = (texts: string[]) => texts.map((text) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`).join("");
  const SERIF = "font-family:Georgia,'Times New Roman',serif;color:#2f3432;font-size:17px;line-height:1.6";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#efece4">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efece4"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fdfcf9">
<tr><td align="center" style="padding:28px 20px 20px"><img src="${pictures}/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
<tr><td><img src="${pictures}/4-kirtan.jpg" width="560" alt="An evening of kirtan with Just Prem" style="display:block;width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:34px 32px 10px;${SERIF}"><h1 style="margin:0 0 18px;font-weight:normal;font-size:30px;line-height:1.25">${escapeHtml(heading)}</h1>${words(paragraphs)}</td></tr>
${button ? `<tr><td align="center" style="padding:6px 32px 26px;font-family:Arial,Helvetica,sans-serif"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#5a7262;color:#ffffff;text-decoration:none;font-size:16px;padding:16px 30px">${escapeHtml(button.label)}</a></td></tr>` : ""}
<tr><td style="padding:6px 32px 24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#2f3432">${rows.map(([key, value]) => `<tr><td style="padding:9px 12px 9px 0;border-top:1px solid #e6e2d8;color:#5b645e;white-space:nowrap;vertical-align:top">${escapeHtml(key)}</td><td style="padding:9px 0;border-top:1px solid #e6e2d8;word-break:break-word">${escapeHtml(value)}</td></tr>`).join("")}</table></td></tr>
<tr><td style="padding:0 32px 30px;${SERIF}">${words(after)}<p style="margin:0">With love,<br>your JustPrem family</p></td></tr>
</table></td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, ...(button ? [`${button.label}: ${button.url}`] : []), rows.map((row) => row.join(": ")).join("\n"), ...after, "With love,\nyour JustPrem family"].join("\n\n");
  return { fromName: "JustPrem", to, replyTo: TEAM_EMAIL, subject: subject.replace(/[\r\n]+/g, " "), html, text, attachments };
}

type Transfer = { to: string; name?: string | null; course: string; /** What starts when, for Level 2 before the day it goes live. */ opens: string | null; amount: string; code: string; wiseUrl: string | null; /** Set when the buyer pays by UPI, in place of Wise. */ upiTo?: string; attachments?: MailAttachment[] };

/** A course order by bank transfer: what to pay, and what happens next. */
export const transferEmail = ({ to, name, course, opens, amount, code, wiseUrl, upiTo, attachments }: Transfer) =>
  photoMail({
    to,
    subject: `Thank you, your place is saved (${code})`,
    heading: `Thank you, ${firstNameOf(name)}`,
    paragraphs: [
      `Your place in ${course} is saved. We are happy that you want to sing with us.`,
      `Please ${upiTo ? `pay ${amount} by UPI to ${upiTo}` : wiseUrl ? `pay ${amount} with Wise` : `transfer ${amount} to the bank account below`} and write ${code} in the message. If you have paid already, there is nothing else to do.`,
    ],
    ...(wiseUrl ? { button: { label: `Pay ${amount} with Wise`, url: wiseUrl } } : {}),
    rows: [
      ["Course", course],
      ["Amount", amount],
      ["Order number", code],
      upiTo ? ["UPI", upiTo] : ["Bank transfer", "vitthal prem travels llp, IBAN BE75 9059 5938 2951, BIC TRWIBEB1XXX"],
      ["Your login", to],
    ],
    after: [opens ? `When your money arrives, we send you another email with your way in. ${opens}` : "When your money arrives, your course opens and we send you another email with the button to your first lesson.", "A question? Just reply to this email."],
    attachments,
  });

type Arrived = { to: string; name?: string | null; items: string; amount: string; code: string };

/** A harmonium order by bank transfer: the money is here. */
export const transferArrivedEmail = ({ to, name, items, amount, code }: Arrived) =>
  photoMail({
    to,
    subject: `Your payment has arrived (${code})`,
    heading: `Thank you, ${firstNameOf(name)}`,
    paragraphs: ["Your payment has arrived and your order is confirmed.", "We now prepare your harmonium for its journey, and we write to you when it is on its way."],
    rows: [
      ["Order", items],
      ["Paid", amount],
      ["Order number", code],
    ],
    after: ["A question? Just reply to this email."],
  });
