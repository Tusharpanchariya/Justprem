import type { SupabaseClient } from "@supabase/supabase-js";
import { sendTransactionalEmails, type TransactionalMessage } from "@/lib/mailer";

/** The private storage for homework: PDFs and audio exercises. */
export const HOMEWORK_BUCKET = "lesson-homework";

/** A file is either written into the record, or fetched from the homework storage at the moment of sending. */
type SavedAttachment = { filename: string; contentType: string } & ({ content: string } | { path: string });
type SavedMessage = Omit<TransactionalMessage, "attachments"> & { attachments: SavedAttachment[] };
export type LessonEmail = TransactionalMessage & { toStudent: boolean; homework?: { name: string; path: string; type: string }[] };
type Row = { id: string; message: SavedMessage; tries: number; updated_at: string };

const MAX_TRIES = 5;
const MINUTE = 60_000;

const saved = ({ fromName, to, replyTo, subject, html, text, attachments = [], homework = [] }: LessonEmail): SavedMessage => ({
  fromName, to, replyTo, subject, html, text,
  attachments: [
    ...attachments.map(({ filename, contentType, content }) => ({ filename, contentType, content: content.toString("base64") })),
    ...homework.map(({ name, path, type }) => ({ filename: name, contentType: type, path })),
  ],
});

/** A homework file that cannot be read never stops the email: the student finds it on the page too. */
async function unpacked(db: SupabaseClient, { attachments, ...message }: SavedMessage): Promise<TransactionalMessage> {
  const files = await Promise.all(
    attachments.map(async (file) => {
      if ("content" in file) return { filename: file.filename, contentType: file.contentType, content: Buffer.from(file.content, "base64") };
      const { data, error } = await db.storage.from(HOMEWORK_BUCKET).download(file.path);
      if (error || !data) return console.error("Homework file for an email:", file.path, error?.message), null;
      return { filename: file.filename, contentType: file.contentType, content: Buffer.from(await data.arrayBuffer()) };
    }),
  );
  return { ...message, attachments: files.filter((file) => file !== null) };
}

/** Sends one email of the record. Whoever takes the row first sends it, so two runs never send it twice. */
async function attempt(db: SupabaseClient, row: Row) {
  const now = new Date().toISOString();
  const { data: mine } = await db.from("live_lesson_emails").update({ tries: row.tries + 1, updated_at: now }).eq("id", row.id).eq("tries", row.tries).select("id").maybeSingle();
  if (!mine) return false;
  let error = "";
  try {
    const result = await sendTransactionalEmails([await unpacked(db, row.message)]);
    if (!result.ok) error = result.errors.join("; ") || "The email could not be sent.";
  } catch (reason) {
    error = reason instanceof Error ? reason.message : "The email could not be sent.";
  }
  const done = await db.from("live_lesson_emails").update(error ? { state: "failed", error: error.slice(0, 500), updated_at: now } : { state: "sent", error: "", sent_at: now, updated_at: now }).eq("id", row.id);
  if (done.error) console.error("Lesson email record:", row.id, done.error.message);
  if (error) console.error("Lesson email:", row.id, error);
  return !error;
}

/** Writes every email down before it is sent, so none is lost when the sending fails. */
export async function sendLessonEmails(db: SupabaseClient, emails: LessonEmail[], { lessonId, news, usefulUntil = null }: { lessonId: string; news: string; usefulUntil?: string | null }) {
  if (!emails.length) return;
  const { data, error } = await db
    .from("live_lesson_emails")
    .insert(emails.map((email) => ({ lesson_id: lessonId, news, to_email: email.to, to_student: email.toStudent, subject: email.subject, message: saved(email), useful_until: usefulUntil })))
    .select("id,message,tries,updated_at");
  if (error) {
    // Without the record the email still goes out.
    console.error("Lesson email record:", error.message);
    const result = await sendTransactionalEmails(await Promise.all(emails.map((email) => unpacked(db, saved(email)))));
    if (!result.ok) console.error("Lesson email:", news, lessonId, result.errors.join("; "));
    return;
  }
  await Promise.all((data as Row[]).map((row) => attempt(db, row)));
}

/** Failed emails go out again, up to five times in two days. Ones that say nothing useful any more stay where they are. */
export async function retryLessonEmails(db: SupabaseClient, now = Date.now()) {
  const at = (ms: number) => new Date(ms).toISOString();
  const { data, error } = await db
    .from("live_lesson_emails")
    .select("id,message,tries,updated_at")
    .neq("state", "sent")
    .lt("tries", MAX_TRIES)
    .lt("updated_at", at(now - 8 * MINUTE))
    .gt("created_at", at(now - 2 * 24 * 60 * MINUTE))
    .or(`useful_until.is.null,useful_until.gt.${at(now)}`)
    .order("created_at")
    .limit(20);
  if (error) throw new Error(`Lesson emails: ${error.message}`);
  let sent = 0;
  for (const row of data as Row[]) if (await attempt(db, row)) sent += 1;
  // The emails hold names and links, so the record is not kept for ever.
  await db.from("live_lesson_emails").delete().lt("created_at", at(now - 180 * 24 * 60 * MINUTE));
  return sent;
}

/** The team presses "Send again". */
export async function resendLessonEmail(db: SupabaseClient, id: string) {
  const { data } = await db.from("live_lesson_emails").select("id,message,tries,updated_at").eq("id", id).maybeSingle();
  return data ? attempt(db, data as Row) : false;
}
