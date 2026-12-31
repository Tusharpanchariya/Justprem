import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { academyMail, firstNameOf } from "@/lib/academyMail";
import { transferCode } from "@/lib/academy/courseCheckout";
import { courseTitle } from "@/lib/academy/courseHome";
import { isVoice } from "@/lib/i18n/voices";
import { BOOK_ID, hasIncludedLessons, isLevel2, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID, level2IsLive, level2OpensText } from "@/lib/coursePricing";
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

/** Written when the email is sent, so the day disappears once the course is live. */
const day = (courseId: string) => (level2IsLive(Date.now()) ? "" : ` ${level2OpensText([courseId])}`);
const level2Sentence = () => LIVE_LESSONS_ENABLED
  ? `Your place in Bhāva, Level 2, is saved.${day(LEVEL_2_ID)} You choose the times of your four private lessons yourself, in the student area under Live sessions. Your recorded lessons will appear in My Courses.`
  : `Your place in Bhāva, Level 2, is saved.${day(LEVEL_2_ID)} We will write to you about your four private lessons, and your lessons will appear in My Courses.`;
const level2RecordedSentence = () => `Your place in Bhāva, Level 2, is saved.${day(LEVEL_2_RECORDED_ID)} Your recorded lessons and PDFs will appear in My Courses.`;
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

/** Someone who has the course already gets a short note, not the whole welcome letter again. */
const voiceEmail = ({ to, name, courseId, link }: Welcome) =>
  academyMail({
    to,
    subject: `Your lessons are ready: ${courseTitle(courseId)}`,
    heading: `Dear ${firstNameOf(name)}`,
    paragraphs: [
      `Thank you. Modules 1 to 4 of your course are now open in a new voice: ${courseTitle(courseId)}.`,
      "Choose the language at the top of the page, and every lesson plays in it. The kirtans of Module 5 stay as they were sung.",
    ],
    button: { label: "Open my first lesson", url: link },
    after: [
      `Your login is ${to}. The button signs you in and works for 7 days.`,
      "If anything does not open, just reply to this email and we will help you.",
    ],
  });

const SITE_STUDENT = () => siteUrl() + "/student";

/** The words of the welcome letter, once for both the pictures and the plain text. */
function letter(title: string, paid: boolean, courseId: string) {
  return {
    thanks: [
      isLevel2(courseId) ? (hasIncludedLessons([courseId]) ? level2Sentence() : level2RecordedSentence()) : `${paid ? "Your payment has arrived and your" : "Your"} course, ${title}, is open. But first, a real thank you.`,
      "By learning with us you do more than take a course. You support Just Prem, and you help us carry this music, and the love inside it, a little further into the world.",
      "You are also taking your first step into bhakti yoga, the yoga of love. There is nothing to prove here. You sit down, you open the harmonium and you sing. That is how it begins for all of us.",
    ],
    before: "In the Bhagavad Gita, Krishna tells his friend Arjuna how the people who love him spend their days:",
    sanskrit: "satataṁ kīrtayanto māṁ",
    verse: "Always singing of me, steady in their effort, bowing to me with love, they stay close to me.",
    source: "Bhagavad Gita 9.14",
    after: [
      "Always singing. He does not say perfectly singing. So on a day when your fingers cannot find the keys, please smile and keep going. In the same book he promises that on this path no effort is ever lost, and that even a little of it protects us from great fear (Bhagavad Gita 2.40).",
      "Begin small. One breath, one note, one Name. And one day, sing it for someone you love. This is how the light travels from one heart to the next, and from today you are part of it.",
    ],
  };
}

/** Sent after a payment, a code or access by email. It never contains a password. */
export function welcomeEmail(welcome: Welcome): TransactionalMessage {
  const { to, name, courseId, link } = welcome;
  if (courseId === BOOK_ID) return bookEmail(welcome);
  if (isVoice(courseId)) return voiceEmail(welcome);

  const firstName = firstNameOf(name);
  const title = courseTitle(courseId);
  const level1 = courseId === LEVEL_1_ID;
  const button = level1 ? "Open my first lesson" : "Open My Courses";
  const pictures = `${escapeHtml(siteUrl())}/email/academy`;

  const payment = welcome.details;
  const paid = Boolean(payment && !payment.wise && payment.amount !== "Included");
  const said = letter(title, paid, courseId);
  const steps = [
    `Press the button “${button}”. It signs you in on this device. It works for 7 days.`,
    `Later, come back at ${SITE_STUDENT().replace(/^https?:\/\//, "")} and choose “Continue with Google” with ${to}.`,
    "Is this address not a Google account? Use “Forgot password?” on the sign-in page and choose your own password.",
  ];
  const rows = [
    ["Course", title],
    ...(level1
      ? [["Inside", "5 modules, 29 lessons, 11 kirtans with words and chords"]]
      : []),
    ["Your login", to],
    ...(payment
      ? [
          [
            payment.wise ? "Payment reported" : "Payment",
            [payment.amount, payment.method, payment.date].filter(Boolean).join(" · "),
          ],
          ...(payment.orderId ? [["Order number", transferCode(payment.orderId)]] : []),
        ]
      : []),
  ];
  const SERIF =
    "font-family:Georgia,'Times New Roman',serif;color:#2f3432;font-size:17px;line-height:1.65";
  const SANS = "font-family:Arial,Helvetica,sans-serif";
  const banner = (file: string, alt: string) =>
    `<tr><td><img src="${pictures}/${file}.jpg" width="560" alt="${alt}" style="display:block;width:100%;height:auto;border:0"></td></tr>`;
  const words = (texts: string[]) => texts.map((text) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`).join("");
  const press = `<a href="${escapeHtml(link)}" style="display:inline-block;background:#5a7262;color:#ffffff;text-decoration:none;font-size:16px;padding:16px 30px;${SANS}">${button}</a>`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#efece4">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efece4"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fdfcf9">
<tr><td align="center" style="padding:28px 20px 20px"><img src="${pictures}/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
${banner("4-kirtan", "An evening of kirtan with Just Prem")}
<tr><td style="padding:34px 32px 14px;${SERIF}"><h1 style="margin:0 0 18px;font-weight:normal;font-size:31px;line-height:1.25">Thank you, ${escapeHtml(firstName)}</h1>${words(said.thanks)}</td></tr>
<tr><td align="center" style="padding:4px 32px 36px">${press}</td></tr>
${banner("5-mountains", "Morning light over the mountains")}
<tr><td align="center" style="background:#2f4238;padding:30px 32px 32px;font-family:Georgia,'Times New Roman',serif;color:#f7f3e8">
<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#d8ddd2">${escapeHtml(said.before)}</p>
<p style="margin:0 0 10px;font-size:17px;font-style:italic;color:#e7c98f">${said.sanskrit}</p>
<p style="margin:0 0 14px;font-size:23px;line-height:1.45">${escapeHtml(said.verse)}</p>
<p style="margin:0;font-size:14px;color:#d8ddd2">${said.source}</p></td></tr>
<tr><td style="padding:30px 32px 14px;${SERIF}">${words(said.after)}</td></tr>
${level1 ? `${banner("2-your-books", "The Level One book: 11 kirtans and your first chords")}<tr><td style="padding:24px 32px 10px;${SERIF}">${words(["This is your Level One book, with eleven kirtans and your first chords. It is waiting for you in Resources, and every lesson has its own PDF beside the video."])}</td></tr>` : ""}
<tr><td style="padding:14px 32px 8px;${SERIF}"><h2 style="margin:0 0 12px;font-weight:normal;font-size:23px">How to sign in</h2>
<table role="presentation" cellspacing="0" cellpadding="0" style="${SERIF};font-size:16px">${steps.map((step, index) => `<tr><td style="padding:0 14px 12px 0;vertical-align:top;color:#b98559">${index + 1}.</td><td style="padding:0 0 12px;overflow-wrap:anywhere">${escapeHtml(step)}</td></tr>`).join("")}</table></td></tr>
<tr><td align="center" style="padding:8px 32px 30px">${press}</td></tr>
<tr><td style="padding:0 32px 28px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="${SANS};font-size:14px;line-height:1.5;color:#2f3432">${rows.map(([key, value]) => `<tr><td style="padding:9px 14px 9px 0;border-top:1px solid #e6e2d8;color:#5b645e;white-space:nowrap;vertical-align:top">${key}</td><td style="padding:9px 0;border-top:1px solid #e6e2d8;overflow-wrap:anywhere;word-break:break-word">${escapeHtml(value)}</td></tr>`).join("")}</table></td></tr>
${banner("6-singing-together", "Singing together by the water")}
<tr><td style="padding:28px 32px 34px;${SERIF}">${words(["If anything does not open, or you just want to say hello, reply to this email. We read every message."])}<p style="margin:0">With love,<br>Shoorasena Das and the Just Prem family</p></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `Thank you, ${firstName}`,
    ...said.thanks,
    `${button}: ${link}`,
    said.before,
    `${said.sanskrit}\n“${said.verse}”\n${said.source}`,
    ...said.after,
    ...(level1 ? ["Your Level One book is waiting in Resources, and every lesson has its own PDF beside the video."] : []),
    "How to sign in\n" + steps.map((step, index) => `${index + 1}. ${step}`).join("\n"),
    rows.map((row) => row.join(": ")).join("\n"),
    "If anything does not open, or you just want to say hello, reply to this email. We read every message.",
    "With love,\nShoorasena Das and the Just Prem family",
  ].join("\n\n");

  const subject = name?.trim()
    ? `Thank you, ${firstName}. ${isLevel2(courseId) ? "Your place is saved" : "Your course is open"}`
    : `Thank you. ${isLevel2(courseId) ? "Your place is saved" : "Your course is open"}`;
  return {
    fromName: "JustPrem Academy",
    to,
    replyTo: TEAM_EMAIL,
    subject: subject.replace(/[\r\n]+/g, " "),
    html,
    text,
  };
}
