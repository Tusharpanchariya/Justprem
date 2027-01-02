import type { SupabaseClient } from "@supabase/supabase-js";
import { academyMail } from "@/lib/academyMail";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { studentPeople } from "@/lib/student/studentPeople";

/** One approved letter, for one day and a fixed list of students. A next letter needs a new yes, and a new entry here. */
const LETTER = {
  day: "2027-01-04",
  from: "04:15", // UTC, 10:00 in Nepal
  pdf: "week-shri-ram-jai-ram",
  students: [
    "10c6d8fc-c963-47a4-8859-f51db6a8794a",
    "47a1e1a2-f841-4d31-ac2c-2ba4e3a1cc31",
    "1e62ce71-af35-4f92-808d-422a6c1a4bc3",
    "c0e4886f-d904-4a8d-8251-8a019490186a",
    "3aa4aecb-ca4f-49e6-8081-44ae8b4fad27",
  ],
  heading: "Your kirtan for this week",
  paragraphs: [
    "Dear friend,",
    "This week we sing one kirtan together: Shri Ram Jai Ram. It has only three chords, so it is a gentle one to begin with.",
    "Your new practice page is ready. It has the words, the chords and five small days of practice, about ten minutes a day.",
    "If you are still in the first lessons, just sing. You don’t need to play yet, and nobody needs a perfect voice.",
    "If something feels difficult, reply to this email and tell us. We read every message.",
  ],
  button: "Open my practice page",
};

/** Sends the letter on its day, once to each student who still has the course and did not switch course emails off. */
export async function sendWeeklyLetter(db: SupabaseClient, now = new Date()) {
  const stamp = now.toISOString();
  if (stamp.slice(0, 10) !== LETTER.day || stamp.slice(11, 16) < LETTER.from) return { due: false, sent: 0, failed: 0, left: 0 };
  const [courses, settings, people] = await Promise.all([
    db.from("course_enrollments").select("user_id").eq("course_id", LEVEL_1_ID).eq("status", "active").in("user_id", LETTER.students),
    db.from("student_settings").select("user_id,course_updates,email_notifications").in("user_id", LETTER.students),
    studentPeople(db, LETTER.students),
  ]);
  if (courses.error || settings.error) throw new Error("The students could not be read.");
  const quiet = new Set(settings.data.filter((row) => !row.course_updates || !row.email_notifications).map((row) => row.user_id));
  const open = new Set(courses.data.map((row) => row.user_id));
  const key = `letter-${LETTER.day}`;
  let sent = 0, failed = 0, left = 0;
  for (const id of LETTER.students) {
    const to = people.get(id)?.email;
    if (!to || !open.has(id) || quiet.has(id)) {
      left += 1;
      continue;
    }
    // The mark comes first, so two runs at once can never send two letters.
    const mark = await db.from("student_prompts").insert({ user_id: id, key });
    if (mark.error) {
      if (mark.error.code !== "23505") failed += 1;
      continue;
    }
    const mail = await sendTransactionalEmails([
      academyMail({
        to,
        subject: LETTER.heading,
        heading: LETTER.heading,
        paragraphs: LETTER.paragraphs,
        button: { label: LETTER.button, url: `${siteUrl()}/student/resources?pdf=${LETTER.pdf}` },
      }),
    ]).catch(() => ({ ok: false }));
    if (mail.ok) sent += 1;
    else {
      // The mark stays: this runs with every visit, and a mail server can accept a letter and still report an error.
      // The second row shows the team who may have missed it.
      failed += 1;
      await db.from("student_prompts").insert({ user_id: id, key: `${key}-failed` });
    }
  }
  return { due: true, sent, failed, left };
}
