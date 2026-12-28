import { academyMail, firstNameOf } from "@/lib/academyMail";
import { courseTitle } from "@/lib/academy/courseHome";
import { BOOK_ID, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { escapeHtml } from "@/lib/escapeHtml";
import type { TransactionalMessage } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";

import type { EnrollmentDetails } from "./studentNotice";
type Welcome = {
  details?: EnrollmentDetails;
  to: string;
  name?: string | null;
  courseId: string;
  link: string;
};

const LEVEL_2_SENTENCE =
  "Your place in Bhāva, Level 2, is saved. We will write to you about your four private lessons, and your lessons will appear in My Courses.";
const OPEN_SENTENCE =
  "You do not need a perfect voice, and you do not need to hurry. Begin with one breath, one note and one Name.";

const bookEmail = ({ to, name, link }: Welcome) =>
  academyMail({
    to,
    subject: "Your book is ready",
    heading: `Dear ${firstNameOf(name)}`,
    paragraphs: [
      "Your Level One book, Just Play Sing Prem, is ready. Eleven kirtans and your first chords, page by page.",
      "Choose the cover you love, and keep the book beside your harmonium.",
    ],
    button: { label: "Open my book", url: link },
    after: [
      `Your login is ${to}. The button signs you in and works for 7 days. After that, use “Forgot password?” on the sign-in page.`,
      "If anything does not open, just reply to this email and we will help you.",
    ],
  });

/** Sent after a payment, a code or access by email. It never contains a password. */
export function welcomeEmail(welcome: Welcome): TransactionalMessage {
  const { to, name, courseId, link } = welcome;
  if (courseId === BOOK_ID) return bookEmail(welcome);

  const firstName = firstNameOf(name);
  const title = courseTitle(courseId);
  const level1 = courseId === LEVEL_1_ID;
  const level2 = courseId === LEVEL_2_ID;
  const button = level1 ? "Open my first lesson" : "Open My Courses";
  const pictures = `${escapeHtml(siteUrl())}/email/academy`;

  const payment = welcome.details;
  const rows = [
    ["Course", title],
    ...(level1
      ? [["Inside", "5 modules, 29 lessons, 11 kirtans with words and chords"]]
      : []),
    ["Your access", "Online. Open it on your computer and your phone."],
    ["Your login", to],
    ...(payment
      ? [
          [
            payment.wise ? "Payment reported" : "Payment",
            payment.amount + " · " + payment.method + " " + payment.date,
          ],
          ...(payment.orderId ? [["Order", payment.orderId]] : []),
        ]
      : []),
    ["Come back", siteUrl() + "/student"],
  ];
  const SERIF =
    "font-family:Georgia,'Times New Roman',serif;color:#2f3432;font-size:17px;line-height:1.6";
  const banner = (file: string, alt: string) =>
    `<tr><td><img src="${pictures}/${file}.jpg" width="560" alt="${alt}" style="display:block;width:100%;height:auto;border:0"></td></tr>`;
  const words = (content: string) =>
    `<tr><td style="padding:26px 32px;${SERIF}">${content}</td></tr>`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#efece4">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efece4"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fdfcf9">
<tr><td align="center" style="padding:28px 20px 20px"><img src="${pictures}/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
${banner("1-welcome", "Shoorasena Das with a harmonium in the Himalayas")}
<tr><td style="padding:34px 32px 26px;${SERIF}">
<h1 style="margin:0 0 18px;font-weight:normal;font-size:30px;line-height:1.25">Welcome, ${escapeHtml(firstName)}</h1>
<p style="margin:0 0 16px">Thank you for choosing this path. We are so happy to sing with you.</p>
<p style="margin:0">${level2 ? escapeHtml(LEVEL_2_SENTENCE) : `Your course, <strong>${escapeHtml(title)}</strong>, is open. ${OPEN_SENTENCE}`}</p>
</td></tr>
<tr><td align="center" style="padding:6px 32px 30px;font-family:Arial,Helvetica,sans-serif">
<a href="${escapeHtml(link)}" style="display:inline-block;background:#5a7262;color:#ffffff;text-decoration:none;font-size:16px;padding:16px 30px">${button}</a>
<p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#5b645e">Your login is <strong style="word-break:break-all">${escapeHtml(to)}</strong>. The button signs you in and lets you choose a password. It works for 7 days. After that, use “Forgot password?” on the sign-in page.</p>
</td></tr>
${words(`<h2>Your course details</h2><table style="width:100%;table-layout:fixed;font:14px Arial,sans-serif">${rows.map(([key, value]) => `<tr><td style="padding:8px 4px">${key}</td><td style="overflow-wrap:anywhere;word-break:break-word">${escapeHtml(value)}</td></tr>`).join("")}</table>`)}
${level1 ? `${banner("2-your-books", "The Level One book: 11 kirtans and your first chords")}${words("Your Level One book is waiting in <strong>Resources</strong>. Each lesson has its own PDF beside the video.")}${banner("3-inside-the-lessons", "The keys light up as the teacher plays")}` : ""}
${words(`<p style="margin:0 0 26px">If anything does not open, just reply to this email and we will help you.</p><p style="margin:0">With love,<br>Shoorasena Das and the JustPrem family</p>`)}
</table></td></tr></table></body></html>`;

  const text = [
    `Welcome, ${firstName}`,
    "Thank you for choosing this path. We are so happy to sing with you.",
    level2
      ? LEVEL_2_SENTENCE
      : `Your course, ${title}, is open. ${OPEN_SENTENCE}`,
    `${button}: ${link}`,
    `Your login is ${to}. The link signs you in and lets you choose a password. It works for 7 days. After that, use “Forgot password?” on the sign-in page.`,
    ...rows.map((row) => row.join(": ")),
    ...(level1
      ? [
          "Your Level One book is waiting in Resources. Each lesson has its own PDF beside the video.",
        ]
      : []),
    "If anything does not open, just reply to this email and we will help you.",
    "With love,\nShoorasena Das and the JustPrem family",
  ].join("\n\n");

  const subject = name?.trim()
    ? `Welcome to Sound of Devotion, ${firstName}`
    : "Welcome to Sound of Devotion";
  return {
    fromName: "JustPrem Academy",
    to,
    replyTo: TEAM_EMAIL,
    subject: subject.replace(/[\r\n]+/g, " "),
    html,
    text,
  };
}
