import { formatMoney } from "@/lib/academy/courseCheckout";
import { academyMail, firstNameOf } from "@/lib/academyMail";
import { getAcademySettings } from "@/lib/academySettings";
import { LIVE_LESSON } from "@/lib/coursePricing";
import { sendTransactionalEmails, type MailAttachment } from "@/lib/mailer";
import type { LessonEmail } from "@/lib/academy/lessonOutbox";
import { sameZone, zonePlace } from "@/lib/lessonZones";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";

export type LessonForMail = { id: string; starts_at: string; ends_at: string; zone: string; note: string; reply: string; zoom_url: string | null; kind: "included" | "paid" | "credit"; pay_until: string | null; updated_at: string; homework: string[]; feedback: string; goal: string; recording_until: string | null };
type Person = { name: string; email: string };
export type Teacher = { id: string; name: string; teaches: string; email: string; zoom_url: string; is_main: boolean; active: boolean };

export const TEACHER_ZONE = "Asia/Kathmandu";
export const lessonsUrl = () => `${siteUrl()}/student/live-classes`;
const PANEL_URL = "https://justprem-panel.vercel.app/panel/";

/** "Tuesday, 12 January, 14:00 (Berlin time)" */
export function lessonDay(iso: string, zone: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone });
  const hour = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });
  const place = sameZone(zone) === TEACHER_ZONE ? "Nepal" : zonePlace(zone);
  return `${day}, ${hour} (${place} time)`;
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d+/g, "");
const icsText = (text: string) => text.replace(/[\\;,]/g, (sign) => `\\${sign}`).replace(/\r?\n/g, "\\n");
/** Lines of a calendar file are at most 75 bytes long. */
const fold = (line: string) => line.match(/.{1,70}/gu)!.join("\r\n ");

/** The lesson for any calendar, with a reminder one hour before. A newer file for the same lesson replaces the older one. */
export function lessonCalendar(lesson: LessonForMail, title: string): MailAttachment {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JustPrem//Lessons//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:lesson-${lesson.id}@justprem`,
    `SEQUENCE:${Math.floor(Date.parse(lesson.updated_at) / 1000) % 2_000_000_000}`,
    `DTSTAMP:${stamp(lesson.updated_at)}`, `DTSTART:${stamp(lesson.starts_at)}`, `DTEND:${stamp(lesson.ends_at)}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(lesson.zoom_url ? `Join on Zoom: ${lesson.zoom_url}` : `Your lessons: ${lessonsUrl()}`)}`,
    ...(lesson.zoom_url ? [`LOCATION:${icsText(lesson.zoom_url)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1H", `DESCRIPTION:${icsText(title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ];
  return { filename: "lesson.ics", content: Buffer.from(lines.map(fold).join("\r\n") + "\r\n"), contentType: "text/calendar; charset=utf-8; method=PUBLISH" };
}

const oneLine = (text: string) => text.replace(/[\r\n]+/g, " ");
/** One price for each student. An email does not know the country, but the times are in the student's own zone. */
const price = (zone: string) => (sameZone(zone) === "Asia/Kolkata" ? formatMoney(LIVE_LESSON.priceINR, "INR") : formatMoney(LIVE_LESSON.priceEUR));

export type LessonNews = "asked" | "accepted" | "offered" | "agreed" | "refused" | "declined" | "booked" | "moving" | "taken_back" | "zoom" | "homework" | "tomorrow" | "unpaid" | "unanswered" | "cancelled" | "moved" | "called_off" | "soon" | "recording" | "used_up";

/** `before` is the time a booked lesson had until now. `by` is who made the change in the panel, when somebody did. */
export type LessonChange = { before?: string; by?: "owner" | "teacher"; files?: { name: string; path: string; type: string; size: number }[] };
/** More than this together stays on the page, because many mailboxes refuse large emails. */
const MAX_ATTACHED = 8 * 1024 * 1024;

/** Who hears what. Every email is written here, so the words are easy to find. The outbox sends them. */
export async function lessonMails(news: LessonNews, lesson: LessonForMail, student: Person, teacher: Teacher, { before, by, files = [] }: LessonChange = {}): Promise<LessonEmail[]> {
  const name = firstNameOf(student.name);
  const theirs = lessonDay(lesson.starts_at, lesson.zone);
  const ours = lessonDay(lesson.starts_at, TEACHER_ZONE);
  const reply = lesson.reply ? [`Your teacher writes:\n${lesson.reply}`] : [];
  const zoom = lesson.zoom_url ? "Press the button a few minutes before the lesson starts." : "The way to Zoom comes in another email before the lesson.";
  const attach = files.length > 0 && files.reduce((sum, { size }) => sum + size, 0) <= MAX_ATTACHED;
  const open = { label: "Open my lessons", url: lessonsUrl() };
  const join = lesson.zoom_url ? { button: { label: "Join on Zoom", url: lesson.zoom_url }, secondaryButton: open } : { button: open };
  const calendar = (title: string) => ({ attachments: [lessonCalendar(lesson, title)] });

  type Words = Pick<Parameters<typeof academyMail>[0], "subject" | "heading" | "paragraphs" | "button" | "secondaryButton" | "after" | "attachments">;
  const toStudent: Partial<Record<LessonNews, Words>> = {
    accepted: { subject: "Your teacher said yes", heading: "Your teacher said yes", paragraphs: [`Dear ${name},`, `Your lesson with ${teacher.name} can be on ${theirs}.`, ...reply, `It is booked as soon as it is paid: ${price(lesson.zone)}. The time is held for you until ${lesson.pay_until ? lessonDay(lesson.pay_until, lesson.zone) : "then"}.`], button: { label: "Pay and book", url: lessonsUrl() } },
    offered: { subject: "Your teacher offers another time", heading: "Does this time fit you?", paragraphs: [`Dear ${name},`, `${teacher.name} can meet you on ${theirs}.`, ...(before ? [`This takes the place of your lesson on ${lessonDay(before, lesson.zone)}. Please take the old time out of your calendar.`] : []), ...reply, "Please say yes or no on your lessons page."], button: { label: "Answer", url: lessonsUrl() } },
    declined: { subject: "This time is not possible", heading: "This time is not possible", paragraphs: [`Dear ${name},`, `${teacher.name} cannot meet you on ${theirs}.`, ...reply, "Please choose another time that fits you."], button: { label: "Choose another time", url: lessonsUrl() } },
    booked: { subject: `Your lesson is booked: ${theirs}`, heading: "Your lesson is booked", paragraphs: [`Dear ${name},`, `You meet ${teacher.name} on ${theirs}, for ${LIVE_LESSON.minutes} minutes.`, ...reply, zoom], ...join, after: ["Open the attached file to put the lesson in your calendar. It reminds you one hour before.", "Do you need another time? Write to your teacher as early as you can."], ...calendar(`Lesson with ${teacher.name}, Just Prem`) },
    moving: { subject: "Your lesson needs a new time", heading: "We look for a new time", paragraphs: [`Dear ${name},`, `The lesson with ${teacher.name} on ${theirs} cannot take place at that time. If it is in your calendar, please take it out.`, ...reply, "Your lesson is not lost. Your teacher offers you a new time, and you can also write which days fit you."], button: open },
    zoom: { subject: `The way to Zoom for your lesson: ${theirs}`, heading: "Your Zoom link", paragraphs: [`Dear ${name},`, `This is the link for your lesson with ${teacher.name} on ${theirs}.`], ...join, ...calendar(`Lesson with ${teacher.name}, Just Prem`) },
    unpaid: { subject: "Your lesson time is free again", heading: "Your lesson time is free again", paragraphs: [`Dear ${name},`, `Your lesson with ${teacher.name} on ${theirs} was not paid in time, so it is not booked.`, "Would you still like a lesson? Please choose a time again."], button: { label: "Choose a time", url: lessonsUrl() } },
    unanswered: { subject: "Your request had no answer", heading: "Please choose another time", paragraphs: [`Dear ${name},`, `We are sorry. ${teacher.name} could not answer your request for ${theirs} in time. You did not pay anything for it.`, "Please choose another time that fits you."], button: { label: "Choose another time", url: lessonsUrl() } },
    cancelled: { subject: "Your lesson is cancelled", heading: "Your lesson is cancelled", paragraphs: [`Dear ${name},`, `Your lesson with ${teacher.name} on ${theirs} does not take place. Please take it out of your calendar.`, ...(lesson.kind === "paid" ? ["Your money goes back the way you paid it."] : []), "Do you have a question? Just reply to this email."] },
    homework: { subject: "Your homework is waiting", heading: "Your homework is waiting", paragraphs: [`Dear ${name},`, ...(lesson.feedback ? [`${teacher.name} writes:\n${lesson.feedback}`] : []), `This is what to practise after your lesson:\n${lesson.homework.map((line) => `• ${line}`).join("\n")}`, ...(lesson.goal ? [`Your goal until the next lesson: ${lesson.goal}`] : []), ...(files.length ? [`${attach ? "Your files are attached, and they also wait on your page" : "Your files wait on your page"}: ${files.map((file) => file.name).join(", ")}.`] : []), "Tick each line on your page when you have practised it."], button: { label: "See my homework", url: `${lessonsUrl()}?tab=homework` } },
    tomorrow: { subject: `Your lesson: ${theirs}`, heading: "Your lesson is coming", paragraphs: [`Dear ${name},`, `You meet ${teacher.name} on ${theirs}.`, zoom, "Have your harmonium ready, and a glass of water."], ...join },
    soon: { subject: "Your lesson starts in about an hour", heading: "In about an hour", paragraphs: [`Dear ${name},`, `You meet ${teacher.name} on ${theirs}.`, zoom], ...join },
    moved: { subject: `Your lesson has a new time: ${theirs}`, heading: "Your new time is booked", paragraphs: [`Dear ${name},`, `You meet ${teacher.name} on ${theirs}.`, ...(before ? [`Your old time, ${lessonDay(before, lesson.zone)}, is free again.`] : []), zoom], ...join, after: ["Open the attached file to put the new time in your calendar. It takes the place of the old one."], ...calendar(`Lesson with ${teacher.name}, Just Prem`) },
    called_off: { subject: `You cancelled your lesson: ${theirs}`, heading: "Your lesson is cancelled", paragraphs: [`Dear ${name},`, `Your lesson with ${teacher.name} on ${theirs} does not take place. Please take it out of your calendar.`, lesson.kind === "paid" ? "What you paid is not lost. Your teacher offers you a new time, and you can also write which days fit you." : "The lesson is back in the number you have left. Choose a new time whenever you like."], button: { label: "Open my lessons", url: lessonsUrl() } },
    recording: { subject: "Your lesson recording is ready", heading: "Watch your lesson again", paragraphs: [`Dear ${name},`, `The recording of your lesson with ${teacher.name} on ${theirs} is ready.`, ...(lesson.recording_until ? [`You can watch it until ${new Date(lesson.recording_until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: lesson.zone })}.`] : []), "It is only for you. Please do not share it."], button: { label: "Watch the recording", url: `${lessonsUrl()}?tab=lessons` } },
    used_up: { subject: "You have used all your lessons", heading: "Shall we go on together?", paragraphs: [`Dear ${name},`, "You have used all the lessons you had. Thank you for every hour of practice.", "Would you like to continue? You can add one lesson or a package on your page."], button: { label: "Add lessons", url: `${lessonsUrl()}?tab=book` } },
  };
  const wish = lesson.note ? [`They write:\n${lesson.note}`] : [];
  const panel = { label: "Open Live sessions", url: PANEL_URL };
  const toTeam: Partial<Record<LessonNews, Words>> = {
    asked: { subject: `${student.name} asks for a lesson, ${ours}`, heading: "A student asks for a lesson", paragraphs: [`${student.name} (${student.email}) would like a lesson on ${ours}.`, ...wish, lesson.kind === "included" ? "This is one of their included lessons." : lesson.kind === "credit" ? "This is one of the lessons of their package." : `They pay ${price(lesson.zone)} after you say yes.`], button: panel },
    agreed: { subject: `${student.name} said yes to your time`, heading: "Your new time fits", paragraphs: [`${student.name} said yes to ${ours}. Now the payment is open.`], button: panel },
    refused: { subject: `${student.name} cannot at the time you offered`, heading: "The offered time does not fit", paragraphs: [`${student.name} (${student.email}) said no to ${ours}. Please offer another time or write to them.`], button: panel },
    taken_back: { subject: `${student.name} took back a request`, heading: "A request was taken back", paragraphs: [`${student.name} no longer asks for ${ours}. The time is free again.`], button: panel },
    unpaid: { subject: `Not paid in time: ${student.name}, ${ours}`, heading: "A lesson was not paid", paragraphs: [`${student.name} did not pay in time for ${ours}. The time is free again.`], button: panel },
    cancelled: { subject: `Lesson cancelled: ${student.name}, ${ours}`, heading: "A lesson is cancelled", paragraphs: [`The lesson with ${student.name} on ${ours} does not take place, because the payment went back or the course was closed. Please take it out of your calendar.`], button: panel },
    booked: { subject: `Lesson booked: ${student.name}, ${ours}`, heading: "A lesson is booked", paragraphs: [`${student.name} (${student.email}), ${ours}, ${LIVE_LESSON.minutes} minutes.`, ...wish, lesson.zoom_url ? `Zoom: ${lesson.zoom_url}` : "There is no Zoom link yet. Please add it in the panel, then the student gets it by email."], button: panel, ...calendar(`Lesson with ${student.name}`) },
    tomorrow: { subject: `Your lesson with ${student.name}: ${ours}`, heading: "A lesson is coming", paragraphs: [`${student.name}, ${ours}.`, ...wish, lesson.zoom_url ? `Zoom: ${lesson.zoom_url}` : "There is no Zoom link yet. Please add it in the panel."], button: panel },
    soon: { subject: `In about an hour: ${student.name}`, heading: "A lesson starts in about an hour", paragraphs: [`${student.name}, ${ours}.`, ...wish, lesson.zoom_url ? `Zoom: ${lesson.zoom_url}` : "There is no Zoom link yet. Please add it in the panel now."], button: panel },
    moved: { subject: `Moved by the student: ${student.name}, ${ours}`, heading: "A lesson has a new time", paragraphs: [`${student.name} (${student.email}) chose another of your free times: ${ours}.`, ...(before ? [`The old time was ${lessonDay(before, TEACHER_ZONE)}. It is free again.`] : [])], button: panel, ...calendar(`Lesson with ${student.name}`) },
    called_off: { subject: `Cancelled by the student: ${student.name}, ${ours}`, heading: "A student cancelled a lesson", paragraphs: [`${student.name} (${student.email}) cannot come on ${ours}. The time is free again. Please take the lesson out of your calendar.`, lesson.kind === "paid" ? "The lesson is paid, so it waits under Requests for a new time." : "The lesson went back to the number they have left."], button: panel },
    unanswered: { subject: `No answer in time: ${student.name}, ${ours}`, heading: "A request ran out", paragraphs: [`${student.name} (${student.email}) asked for a lesson on ${ours}, and the time came before an answer. The student was told to choose another time.`, "A few kind words from you would be nice."], button: panel },
    // A payment that came late, when the time was no longer free.
    moving: { subject: `Paid, but without a time: ${student.name}`, heading: "A lesson needs a new time", paragraphs: [`${student.name} (${student.email}) paid for the lesson on ${ours}, but that time is no longer free. Please offer a new time under Requests.`], button: panel },
  };
  // The owner changed something for another teacher, so that teacher hears of it.
  const changed = "Shoorasena Das changed this for you in the panel.";
  const byOwner: Partial<Record<LessonNews, Words>> = {
    accepted: { subject: `Yes to ${student.name}, ${ours}`, heading: "A request was accepted for you", paragraphs: [`${student.name}, ${ours}. The lesson is booked as soon as it is paid.`, changed], button: panel },
    declined: { subject: `No to ${student.name}, ${ours}`, heading: "A request was declined for you", paragraphs: [`${student.name}, ${ours}. The time is free again.`, changed], button: panel },
    offered: { subject: `New time offered to ${student.name}: ${ours}`, heading: "A new time was offered", paragraphs: [`${student.name} was asked if ${ours} fits.`, ...(before ? [`It takes the place of your lesson on ${lessonDay(before, TEACHER_ZONE)}. Please take the old time out of your calendar.`] : []), "You get an email as soon as they answer.", changed], button: panel },
    moving: { subject: `Your lesson does not take place at this time: ${student.name}, ${ours}`, heading: "Your lesson needs a new time", paragraphs: [`The lesson with ${student.name} on ${ours} does not take place at that time. Please take it out of your calendar.`, "It is not lost. It waits for a new time under Requests.", changed], button: panel },
    zoom: { subject: `New Zoom link: ${student.name}, ${ours}`, heading: "Your lesson has a new Zoom link", paragraphs: [`${student.name}, ${ours}.`, `Zoom: ${lesson.zoom_url}`, changed], button: panel, ...calendar(`Lesson with ${student.name}`) },
  };
  // The owner's copy for the lessons of the other teachers.
  const both = `${student.name} with ${teacher.name}`;
  const toOwner: Partial<Record<LessonNews, Words>> = {
    booked: { subject: `Booked: ${both}, ${ours}`, heading: "A lesson is booked", paragraphs: [`${both}, ${ours}.`, ...(lesson.zoom_url ? [] : [`${teacher.name} has no Zoom link for it yet.`])], button: panel },
    ...(before ? { offered: { subject: `Moved: ${both}`, heading: "A lesson is moved", paragraphs: [`${both}. ${teacher.name} offers ${ours} in place of ${lessonDay(before, TEACHER_ZONE)}. It is booked again when the student says yes.`], button: panel } } : {}),
    moving: { subject: `Needs a new time: ${both}`, heading: "A lesson needs a new time", paragraphs: [`${both}. The lesson on ${ours} does not take place at that time, and has no new time yet.`], button: panel },
    cancelled: { subject: `Cancelled: ${both}, ${ours}`, heading: "A lesson is cancelled", paragraphs: [`${both}. The lesson on ${ours} does not take place, because the payment went back or the course was closed.`], button: panel },
  };

  const mails: LessonEmail[] = [];
  const student_ = toStudent[news];
  if (student_) mails.push({ ...academyMail({ to: student.email, ...student_, subject: oneLine(student_.subject) }), toStudent: true, homework: news === "homework" && attach ? files : [] });
  // Nobody gets an email about what they have just done themselves in the panel.
  const team = by === "owner" && !teacher.is_main ? (byOwner[news] ?? toTeam[news]) : by && news === "moving" ? undefined : toTeam[news];
  if (team) for (const to of await teacherRecipients(teacher)) mails.push({ ...academyMail({ to, signed: false, replyTo: student.email, ...team, subject: oneLine(team.subject) }), toStudent: false });
  // Without an own address the teacher's email went to the owner already.
  const copy = !teacher.is_main && teacher.email && by !== "owner" ? toOwner[news] : undefined;
  if (copy) for (const to of await ownerRecipients()) mails.push({ ...academyMail({ to, signed: false, replyTo: teacher.email, ...copy, subject: oneLine(copy.subject) }), toStudent: false });
  return mails;
}

/** The main teacher without an own address hears of everything at the team addresses. */
const ownerRecipients = async () => (await getAcademySettings().catch(() => null))?.studentRecipients ?? [TEAM_EMAIL];
const teacherRecipients = async (teacher: Teacher) => teacher.email ? [teacher.email] : ownerRecipients();

export async function sendMessageMail(student: Person, teacher: Teacher, body: string, fromTeacher: boolean) {
  const mails = fromTeacher
    ? [academyMail({ to: student.email, subject: oneLine(`A message from ${teacher.name}`), heading: `${teacher.name} wrote to you`, paragraphs: [body], button: { label: "Answer", url: `${lessonsUrl()}?tab=messages` } })]
    : (await teacherRecipients(teacher)).map((to) => academyMail({ to, signed: false, replyTo: student.email, subject: oneLine(`Message from ${student.name}`), heading: `${student.name} writes`, paragraphs: [body], button: { label: "Answer in the panel", url: PANEL_URL } }));
  return sendTransactionalEmails(mails);
}
