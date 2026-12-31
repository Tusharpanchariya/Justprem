import { sendInstallmentReminders } from "@/lib/academy/installmentPlan";
import { retryLessonEmails } from "@/lib/academy/lessonOutbox";
import { remindOfLessons } from "@/lib/academy/liveLessons";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { recheckPayments } from "@/lib/academy/recheckPayments";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { studentPeople } from "@/lib/student/studentPeople";
import { TEAM_EMAIL } from "@/lib/teamEmail";
import { sendWeeklyLetter } from "@/lib/academy/weeklyLetter";
import { sendTransactionalEmails } from "@/lib/mailer";
import { academyMail } from "@/lib/academyMail";
import { siteUrl } from "@/lib/siteUrl";
export const maxDuration = 60;
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return new Response(null, { status: 401 });
  const db = createSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  await recheckPayments(db).catch((error) => console.error("Payment check:", error));
  await sendInstallmentReminders(db).catch((error) => console.error("Installment reminders:", error));
  if (LIVE_LESSONS_ENABLED) {
    await remindOfLessons(db, "tomorrow", 30).catch((error) => console.error("Lesson reminders:", error));
    await retryLessonEmails(db).catch((error) => console.error("Lesson emails:", error));
  }
  // Only a second chance on the day itself, for a letter that did not go out in the morning.
  await sendWeeklyLetter(db).catch((error) => console.error("Weekly letter:", error));
  const now = new Date(),
    month = new Date(now);
  month.setUTCMonth(month.getUTCMonth() + 1);
  const [gifts, recordings] = await Promise.all([
    db
      .from("student_gift_balances")
      .select("id,user_id,loves_left,expires_at")
      .is("reminder_sent_at", null)
      .gt("loves_left", 0)
      .gt("expires_at", now.toISOString())
      .lte("expires_at", month.toISOString())
      .limit(40),
    db
      .from("student_kirtans")
      .select("id,user_id")
      .eq("status", "waiting")
      .is("reminder_sent_at", null)
      .lt("created_at", new Date(now.getTime() - 5 * 86400000).toISOString())
      .limit(40),
  ]);
  if (gifts.error || recordings.error) return new Response(null, { status: 503 });
  const people = await studentPeople(
    db,
    gifts.data.map((g) => g.user_id),
  );
  let sent = 0,
    failed = 0;
  for (const row of [...gifts.data, ...recordings.data.map((r) => ({ ...r, expires_at: null, loves_left: null }))]) {
    const gift = row.expires_at !== null;
    const to = gift ? people.get(row.user_id)?.email : TEAM_EMAIL;
    if (!to) {
      failed++;
      continue;
    }
    const table = gift ? "student_gifts" : "student_kirtans";
    const claim = await db
      .from(table)
      .update({ reminder_sent_at: now.toISOString() })
      .eq("id", row.id)
      .is("reminder_sent_at", null)
      .select("id")
      .maybeSingle();
    if (!claim.data) continue;
    const heading = gift ? "Your gift is waiting" : "A kirtan has been waiting for five days";
    try {
      const mail = await sendTransactionalEmails([
        academyMail({
          to,
          heading,
          subject: heading,
          paragraphs: [
            gift
              ? "Use your " + row.loves_left + " loves by " + new Date(row.expires_at).toLocaleDateString("en-GB") + "."
              : "Please listen and send a personal reply.",
          ],
          button: {
            label: gift ? "My Progress" : "Kirtans to hear",
            url: siteUrl() + (gift ? "/student/progress" : "/admin/kirtans-to-hear"),
          },
        }),
      ]);
      if (!mail.ok) throw Error("Delivery failed");
      sent++;
    } catch {
      failed++;
      await db
        .from(table)
        .update({ reminder_sent_at: null })
        .eq("id", row.id)
        .eq("reminder_sent_at", now.toISOString());
    }
  }
  return Response.json({ sent, failed }, { status: failed ? 502 : 200 });
}
