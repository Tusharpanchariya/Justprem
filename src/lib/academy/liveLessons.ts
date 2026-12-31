import type { SupabaseClient } from "@supabase/supabase-js";
import { DIGITAL_POLICY_VERSION } from "@/lib/academy/courseCheckout";
import { HOMEWORK_BUCKET, resendLessonEmail, sendLessonEmails } from "@/lib/academy/lessonOutbox";
import { lessonCalendar, lessonMails, sendMessageMail, type LessonChange, type LessonForMail, type LessonNews, type Teacher } from "@/lib/academy/liveLessonMail";
import { usableZone } from "@/lib/lessonZones";
import { CHANGE_HOURS, hasIncludedLessons, isLevel2, LESSON_TERMS, lessonPack, LEVEL_1_ID, LIVE_LESSON, LIVE_LESSON_ID, PACK_TERMS, RECORDING_DAYS } from "@/lib/coursePricing";
import { studentPeople } from "@/lib/student/studentPeople";
import { sanitizePdfFileBaseName } from "@/lib/storage/courseMaterials";
import { signedUpload, uploadedFile } from "@/lib/storage/signedUpload";
import { createZoomMeeting, deleteZoomMeeting, moveZoomMeeting, zoomConnected } from "@/lib/zoom";

export type LessonStatus = "asked" | "offered" | "accepted" | "booked" | "moving" | "declined" | "cancelled";
export type Lesson = LessonForMail & {
  user_id: string;
  teacher_id: string;
  status: LessonStatus;
  order_id: string | null;
  paid_at: string | null;
  zoom_id: string | null;
  homework_done: number[];
  completed_at: string | null;
  files: string[];
  record_ok: boolean;
  recording_state: "none" | "processing" | "ready";
  recording_url: string | null;
  recording_pass: string | null;
  recording_minutes: number | null;
};
type HomeworkFile = { id: string; teacher_id: string; name: string; path: string; type: string; size: number; ready: boolean; hidden: boolean };
type Message = { id: number; user_id: string; teacher_id: string; from_teacher: boolean; body: string; created_at: string };

const HOUR = 3_600_000;
/** How long before a lesson a student can still ask for it. The database checks the same. */
const ASK_HOURS = 12;
const PAY_HOURS = 48;
/** Statuses of a lesson that takes one from the number a student has. */
const COUNTS: LessonStatus[] = ["asked", "offered", "booked", "moving"];
const HOLDS: LessonStatus[] = ["asked", "offered", "accepted", "booked"];

/** A problem the person can do something about. Its words are shown as they are. */
export class LessonError extends Error {}
const TAKEN = "This time has just been taken. Please choose another one.";
const TOO_LATE = `A lesson can be changed until ${CHANGE_HOURS} hours before it starts. Please write to your teacher.`;
const NOT_ANY_MORE = "This has changed in the meantime. Please look again.";

/** Who may ask for a lesson: every student with Level 1 or Level 2. */
export const mayAskForLessons = (courseIds: string[]) => courseIds.some((id) => id === LEVEL_1_ID || isLevel2(id));

async function must<T>(query: PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error?.code === "23P01") throw new LessonError(TAKEN);
  if (error) throw new Error(`Live lessons: ${error.message}`);
  return data as T;
}

export type { Teacher };
const teachersOf = async (db: SupabaseClient) => (await must(db.from("live_teachers").select("id,name,teaches,email,zoom_url,is_main,active,auto_book").order("is_main", { ascending: false }).order("name"))) as unknown as (Teacher & { auto_book: boolean })[];
async function teacherById(db: SupabaseClient, id: string) {
  const teacher = (await teachersOf(db)).find((one) => one.id === id);
  if (!teacher) throw new LessonError("This teacher does not give lessons at the moment. Please choose another one.");
  return teacher;
}

/** Whose lessons a person may see and change: every teacher's, or only their own. */
export type Scope = "all" | { teacherId: string };
const by = (scope: Scope): LessonChange => ({ by: scope === "all" ? "owner" : "teacher" });
/** Stops a teacher at the lessons of another one. */
export async function ownLesson(db: SupabaseClient, scope: Scope, id: string) {
  if (scope !== "all" && (await lessonById(db, id)).teacher_id !== scope.teacherId) throw new LessonError(NOT_ANY_MORE);
}

const news = async (db: SupabaseClient, kind: LessonNews, lesson: Lesson, how: LessonChange = {}) => {
  const [people, teacher] = await Promise.all([studentPeople(db, [lesson.user_id]), teacherById(db, lesson.teacher_id)]);
  const person = people.get(lesson.user_id);
  if (!person?.email) return;
  // The lesson has changed already. A problem with an email never undoes that, and the outbox tries again.
  await lessonMails(kind, lesson, person, teacher, how)
    .then((mails) => sendLessonEmails(db, mails, { lessonId: lesson.id, news: kind, usefulUntil: ["tomorrow", "soon", "booked", "moved", "zoom", "offered", "accepted"].includes(kind) ? lesson.starts_at : null }))
    .catch((error) => console.error("Lesson email:", kind, lesson.id, error));
};

/** Changes a lesson only while it is still in one of the states the change belongs to. */
async function change(db: SupabaseClient, id: string, from: LessonStatus[], values: Partial<Record<keyof Lesson | "reminded_for" | "reminded_hour_for", unknown>>, userId?: string) {
  let query = db.from("live_lessons").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id).in("status", from);
  if (userId) query = query.eq("user_id", userId);
  const row = await must(query.select("*").maybeSingle());
  if (!row) throw new LessonError(NOT_ANY_MORE);
  return row as unknown as Lesson;
}
const lessonById = async (db: SupabaseClient, id: string, userId?: string) => {
  const query = db.from("live_lessons").select("*").eq("id", id);
  const row = await must((userId ? query.eq("user_id", userId) : query).maybeSingle());
  if (!row) throw new LessonError(NOT_ANY_MORE);
  return row as unknown as Lesson;
};

/** Times that nobody paid or answered are free again. Runs before every reading. */
async function letGo(db: SupabaseClient) {
  const now = new Date().toISOString();
  const [unpaid, unanswered] = await Promise.all([
    must(db.from("live_lessons").update({ status: "cancelled", updated_at: now }).eq("status", "accepted").lt("pay_until", now).select("*")),
    must(db.from("live_lessons").update({ status: "cancelled", updated_at: now }).eq("status", "asked").lt("starts_at", now).select("*")),
    must(db.from("live_lessons").update({ status: "cancelled", updated_at: now }).eq("status", "offered").is("paid_at", null).lt("starts_at", now).select("id")),
    // An offer for a lesson that is paid already never ends as a lost lesson.
    must(db.from("live_lessons").update({ status: "moving", updated_at: now }).eq("status", "offered").not("paid_at", "is", null).lt("starts_at", now).select("id")),
  ]);
  // Each row comes back only once, so nobody gets the same email twice.
  await Promise.all([...(unpaid as unknown as Lesson[]).map((lesson) => news(db, "unpaid", lesson)), ...(unanswered as unknown as Lesson[]).map((lesson) => news(db, "unanswered", lesson))]);
}

/** The free times of every teacher who gives lessons, by the id of the teacher. */
async function freeTimes(db: SupabaseClient, teachers: Teacher[]) {
  const from = new Date(Date.now() + ASK_HOURS * HOUR).toISOString();
  const [times, held] = await Promise.all([
    must(db.from("live_lesson_times").select("teacher_id,starts_at").gt("starts_at", from).order("starts_at").limit(1000)),
    must(db.from("live_lessons").select("teacher_id,starts_at,ends_at").in("status", HOLDS).gt("ends_at", from)),
  ]);
  return Object.fromEntries(teachers.map(({ id }) => [id, times.filter((time) => time.teacher_id === id).map(({ starts_at }) => new Date(starts_at).toISOString()).filter((iso) => {
    const start = Date.parse(iso);
    return !held.some((lesson) => lesson.teacher_id === id && Date.parse(lesson.starts_at) < start + LIVE_LESSON.minutes * 60_000 && Date.parse(lesson.ends_at) > start);
  })])) as Record<string, string[]>;
}

type Credit = { user_id: string; lessons: number };
/**
 * How many lessons a student has. It is always worked out from the lessons themselves and never counted down,
 * so moving, cancelling or completing a lesson twice cannot take two.
 */
function standing(courseIds: string[], credits: Credit[], lessons: Pick<Lesson, "kind" | "status" | "ends_at" | "paid_at" | "completed_at">[], now = Date.now()) {
  const given = { included: hasIncludedLessons(courseIds) ? LIVE_LESSON.includedInLevel2 : 0, credit: credits.reduce((sum, row) => sum + row.lessons, 0) };
  const done = (lesson: (typeof lessons)[number]) => lesson.status === "booked" && (Boolean(lesson.completed_at) || Date.parse(lesson.ends_at) < now);
  const counted = (kind: Lesson["kind"]) => lessons.filter((lesson) => lesson.kind === kind && COUNTS.includes(lesson.status) && (kind !== "paid" || lesson.paid_at));
  const singles = counted("paid"), taken = [...counted("included"), ...counted("credit")];
  const left = Math.max(0, given.included - counted("included").length) + Math.max(0, given.credit - counted("credit").length);
  const completed = [...taken, ...singles].filter(done).length;
  return { completed, reserved: taken.length + singles.length - completed, left, total: taken.length + singles.length + left };
}
const creditsOf = (db: SupabaseClient, userIds: string[]) => must(db.from("live_lesson_credits").select("user_id,lessons").in("user_id", userIds).is("refunded_at", null)) as Promise<unknown> as Promise<Credit[]>;
const activeCourses = async (db: SupabaseClient, userId: string) => (await must(db.from("course_enrollments").select("course_id").eq("status", "active").eq("user_id", userId))).map(({ course_id }) => course_id as string);

/** ready, processing, or gone when its days are over. The link itself never travels with the page. */
const recordingOf = ({ recording_state, recording_until }: Pick<Lesson, "recording_state" | "recording_until">) => (recording_state === "ready" && recording_until && Date.parse(recording_until) < Date.now() ? "gone" : recording_state);
const filesById = async (db: SupabaseClient, ids: string[]) => (ids.length ? ((await must(db.from("live_lesson_files").select("*").in("id", [...new Set(ids)]).eq("ready", true))) as unknown as HomeworkFile[]) : []);

export async function studentLessons(db: SupabaseClient, userId: string, courseIds: string[]) {
  await letGo(db);
  const teachers = await teachersOf(db);
  const open = teachers.filter(({ active }) => active);
  const [free, credits, lessons, messages] = await Promise.all([
    freeTimes(db, open),
    creditsOf(db, [userId]),
    must(db.from("live_lessons").select("*").eq("user_id", userId).order("starts_at", { ascending: false }).limit(200)),
    must(db.from("live_lesson_messages").select("*").eq("user_id", userId).order("id", { ascending: false }).limit(100)),
  ]);
  const own = lessons as unknown as Lesson[];
  const files = new Map((await filesById(db, own.flatMap((lesson) => lesson.files))).map((file) => [file.id, file]));
  const stats = standing(courseIds, credits, own);
  return {
    // Someone who has stopped still has a name in old lessons.
    teachers: teachers.map(({ id, name, teaches, active, auto_book }) => ({ id, name, teaches, active, auto: auto_book })),
    free,
    left: stats.left,
    stats,
    lessons: own.map(({ id, teacher_id, starts_at, ends_at, kind, status, note, reply, pay_until, zoom_url, homework, homework_done, paid_at, completed_at, feedback, goal, files: given, record_ok, recording_state, recording_until, recording_pass }) => ({
      id, feedback, goal, record_ok, completed: Boolean(completed_at), recording: recordingOf({ recording_state, recording_until }), recording_until, recording_pass: recordingOf({ recording_state, recording_until }) === "ready" ? recording_pass : null,
      files: given.flatMap((file) => files.get(file) ?? []).map((file) => ({ id: file.id, name: file.name, audio: file.type.startsWith("audio/") })),
      teacher_id, starts_at, ends_at, kind, status, note, reply, pay_until, zoom_url: status === "booked" ? zoom_url : null, homework, homework_done, paid: Boolean(paid_at),
    })),
    messages: (messages as unknown as Message[]).reverse().map(({ id, teacher_id, from_teacher, body, created_at }) => ({ id, teacher_id, from_teacher, body, created_at })),
  };
}
export type StudentLessons = Awaited<ReturnType<typeof studentLessons>>;

export async function askForLesson(db: SupabaseClient, userId: string, courseIds: string[], ask: { teacherId: string; startsAt: string; note: string; zone: string; record: boolean }) {
  if (!mayAskForLessons(courseIds)) throw new LessonError("Private lessons are for students of Level 1 and Level 2.");
  await letGo(db);
  const { data, error } = await db.rpc("take_live_lesson", {
    p_user_id: userId, p_teacher_id: ask.teacherId, p_starts_at: ask.startsAt, p_minutes: LIVE_LESSON.minutes,
    p_included: hasIncludedLessons(courseIds) ? LIVE_LESSON.includedInLevel2 : 0, p_note: ask.note, p_zone: usableZone(ask.zone) || "Europe/Berlin", p_record: ask.record,
  });
  if (error?.message.includes("not_free")) throw new LessonError(TAKEN);
  if (error?.message.includes("own_time")) throw new LessonError("You have another lesson at this time. Please choose another one.");
  if (error?.message.includes("too_many")) throw new LessonError("You have four open requests. Please wait for your teacher, or take one back.");
  if (error) throw new Error(`Live lessons: ${error.message}`);
  const lesson = await lessonById(db, data as string);
  // The teacher opened this time, so with auto_book nobody has to say yes again: it is booked, or it waits only for the payment.
  if ((await teacherById(db, lesson.teacher_id)).auto_book) {
    const next = await change(db, lesson.id, ["asked"], agreed(lesson));
    return next.status === "booked" ? book(db, next) : undefined;
  }
  await news(db, "asked", lesson);
}

/** The student chooses another free time of the same teacher. It stays the same lesson, so its number does not change. */
export async function moveLesson(db: SupabaseClient, userId: string, id: string, startsAt: string) {
  const old = await lessonById(db, id, userId);
  const { error } = await db.rpc("move_live_lesson", { p_user_id: userId, p_id: id, p_starts_at: startsAt, p_hours: CHANGE_HOURS });
  if (error?.message.includes("not_free")) throw new LessonError(TAKEN);
  if (error?.message.includes("own_time")) throw new LessonError("You have another lesson at this time. Please choose another one.");
  if (error?.message.includes("too_late")) throw new LessonError(TOO_LATE);
  if (error?.message.includes("changed")) throw new LessonError(NOT_ANY_MORE);
  if (error) throw new Error(`Live lessons: ${error.message}`);
  await book(db, await lessonById(db, id), { before: old.starts_at }, "moved");
}

/** An included lesson or one of a package goes back to the number that is left. A single paid one waits for a new time. */
export async function callOff(db: SupabaseClient, userId: string, id: string) {
  const lesson = await lessonById(db, id, userId);
  if (Date.parse(lesson.starts_at) < Date.now() + CHANGE_HOURS * HOUR) throw new LessonError(TOO_LATE);
  const off = await change(db, id, ["booked"], { status: lesson.kind === "paid" ? "moving" : "cancelled", ...(lesson.kind === "paid" ? {} : { zoom_id: null }) }, userId);
  if (lesson.kind !== "paid" && lesson.zoom_id && zoomConnected()) await deleteZoomMeeting(lesson.zoom_id).catch((error) => console.error("Zoom meeting:", error));
  await news(db, "called_off", off);
}

/** The lesson gets its Zoom link and both get their emails. A lesson that is booked already changes nothing. */
async function book(db: SupabaseClient, lesson: Lesson, how?: LessonChange, kind: LessonNews = "booked") {
  const minutes = Math.round((Date.parse(lesson.ends_at) - Date.parse(lesson.starts_at)) / 60_000);
  let link: Pick<Lesson, "zoom_url" | "zoom_id"> | null = null;
  const teacher = await teacherById(db, lesson.teacher_id);
  // The connected Zoom account belongs to the main teacher. Everyone else uses their own room.
  const automatic = teacher.is_main && zoomConnected();
  try {
    if (lesson.zoom_id && automatic) await moveZoomMeeting(lesson.zoom_id, lesson.starts_at, minutes);
    else if (automatic) {
      const person = (await studentPeople(db, [lesson.user_id])).get(lesson.user_id);
      const meeting = await createZoomMeeting(`Lesson with ${person?.name ?? "a student"}`, lesson.starts_at, minutes, lesson.record_ok);
      link = { zoom_url: meeting.url, zoom_id: meeting.id };
    }
  } catch (error) {
    console.error("Zoom meeting:", lesson.id, error);
  }
  if (!link && !lesson.zoom_url && teacher.zoom_url) link = { zoom_url: teacher.zoom_url, zoom_id: null };
  const booked = link ? await change(db, lesson.id, ["booked"], link) : lesson;
  await news(db, kind, booked, how);
}

const payUntil = (startsAt: string) => {
  const end = Math.min(Date.now() + PAY_HOURS * HOUR, Date.parse(startsAt) - HOUR);
  if (end <= Date.now()) throw new LessonError("This time is too near to pay for it. Please choose another one.");
  return new Date(end).toISOString();
};
/** After a yes from both sides: booked when nothing is left to pay, or else waiting for the payment. */
const agreed = (lesson: Lesson) => (lesson.kind !== "paid" || lesson.paid_at ? { status: "booked", pay_until: null, reminded_for: null, reminded_hour_for: null } : { status: "accepted", pay_until: payUntil(lesson.starts_at) });

export async function answerOffer(db: SupabaseClient, userId: string, id: string, yes: boolean) {
  await letGo(db);
  const lesson = await lessonById(db, id, userId);
  if (!yes) {
    // A paid lesson stays with the student. An included one goes back to the number they have left.
    return news(db, "refused", await change(db, id, ["offered"], { status: lesson.paid_at ? "moving" : "cancelled" }, userId));
  }
  const next = await change(db, id, ["offered"], agreed(lesson), userId);
  if (next.status === "booked") return book(db, next);
  await news(db, "agreed", next);
}

/** Only what is not paid yet. A booked lesson moves by agreement, with a message to the teacher. */
export async function takeBack(db: SupabaseClient, userId: string, id: string) {
  await news(db, "taken_back", await change(db, id, ["asked", "accepted"], { status: "cancelled" }, userId));
}

export async function tickHomework(db: SupabaseClient, userId: string, id: string, done: number[]) {
  const lesson = await lessonById(db, id, userId);
  await must(db.from("live_lessons").update({ homework_done: [...new Set(done)].filter((index) => index < lesson.homework.length) }).eq("id", id).eq("user_id", userId).select("id"));
}

/** A teacher writes first only to a student they have a lesson or a conversation with. */
export async function knowsStudent(db: SupabaseClient, teacherId: string, userId: string) {
  const mine = (table: string) => must(db.from(table).select("id").eq("teacher_id", teacherId).eq("user_id", userId).limit(1));
  return (await Promise.all([mine("live_lessons"), mine("live_lesson_messages")])).some((rows) => rows.length);
}

export async function writeMessage(db: SupabaseClient, userId: string, teacherId: string, body: string, fromTeacher: boolean) {
  const teacher = await teacherById(db, teacherId);
  await must(db.from("live_lesson_messages").insert({ user_id: userId, teacher_id: teacherId, body, from_teacher: fromTeacher }).select("id"));
  const person = (await studentPeople(db, [userId])).get(userId);
  if (person?.email) await sendMessageMail(person, teacher, body, fromTeacher).catch((error) => console.error("Lesson message email:", error));
}

/** The order for one accepted lesson. The price never comes from the browser. */
export async function startLessonPayment(db: SupabaseClient, student: { id: string; email: string; name: string }, id: string, method: "paypal" | "upi", inIndia: boolean) {
  await letGo(db);
  const lesson = await lessonById(db, id, student.id);
  if (lesson.status !== "accepted") throw new LessonError(lesson.paid_at ? "This lesson is paid already." : NOT_ANY_MORE);
  const rupees = method === "upi";
  if (rupees && !inIndia) throw new LessonError("The price in rupees is for payments from India. Please choose PayPal.");
  const total = rupees ? LIVE_LESSON.priceINR : LIVE_LESSON.priceEUR;
  // The student is not asked for a country here. XX is the code for an unknown one.
  const country = rupees ? "IN" : "XX";
  const consentId = await must(
    db.rpc("create_checkout_consent", {
      p_email: student.email, p_country_code: country, p_currency: rupees ? "INR" : "EUR", p_order_total: total,
      p_order_snapshot: {
        method, ...(rupees ? { currency: "INR" } : {}), lessonId: lesson.id,
        items: [{ id: LIVE_LESSON_ID, name: `Private lesson with your teacher, ${LIVE_LESSON.minutes} minutes`, quantity: 1, priceEUR: LIVE_LESSON.priceEUR }],
        subtotal: total, deliveryFee: 0, discount: 0, paypalFee: 0, couponCode: null, codeCourseId: null, loves: 0, referralCode: null, studentId: student.id,
      },
      p_customer_snapshot: { name: student.name, phone: "", address: "", city: "", region: "", country: rupees ? "India" : "", postalCode: "" },
      p_policy_version: DIGITAL_POLICY_VERSION, p_policy_snapshot: { version: DIGITAL_POLICY_VERSION, terms: LESSON_TERMS },
    }),
  );
  return { consentId: consentId as string, total };
}

/** The order for a package of lessons. The price never comes from the browser. */
export async function startPackPayment(db: SupabaseClient, student: { id: string; email: string; name: string }, courseIds: string[], packId: string, method: "paypal" | "upi", inIndia: boolean) {
  if (!mayAskForLessons(courseIds)) throw new LessonError("Private lessons are for students of Level 1 and Level 2.");
  const pack = lessonPack(packId);
  if (!pack) throw new LessonError("This package is not there any more. Please reload the page.");
  const rupees = method === "upi";
  if (rupees && !inIndia) throw new LessonError("The price in rupees is for payments from India. Please choose PayPal.");
  const total = rupees ? pack.priceINR : pack.priceEUR;
  const consentId = await must(
    db.rpc("create_checkout_consent", {
      p_email: student.email, p_country_code: rupees ? "IN" : "XX", p_currency: rupees ? "INR" : "EUR", p_order_total: total,
      p_order_snapshot: {
        method, ...(rupees ? { currency: "INR" } : {}), lessonPack: pack.id,
        items: [{ id: pack.id, name: `${pack.lessons} private lessons with your teacher, ${LIVE_LESSON.minutes} minutes each`, quantity: 1, priceEUR: pack.priceEUR }],
        subtotal: total, deliveryFee: 0, discount: 0, paypalFee: 0, couponCode: null, codeCourseId: null, loves: 0, referralCode: null, studentId: student.id,
      },
      p_customer_snapshot: { name: student.name, phone: "", address: "", city: "", region: "", country: rupees ? "India" : "", postalCode: "" },
      p_policy_version: DIGITAL_POLICY_VERSION, p_policy_snapshot: { version: DIGITAL_POLICY_VERSION, terms: PACK_TERMS },
    }),
  );
  return { consentId: consentId as string, total };
}

/** The lessons of a paid package. The order can count only once, however often this runs. */
export async function addPaidPack(db: SupabaseClient, userId: string, packId: string, orderId: string) {
  const pack = lessonPack(packId);
  if (!pack) throw new Error(`Unknown package ${packId}`);
  await must(db.from("live_lesson_credits").upsert({ user_id: userId, lessons: pack.lessons, source: "package", order_id: orderId }, { onConflict: "order_id", ignoreDuplicates: true }).select("id"));
}

/** The money for a package went back. Its lessons that are still to come do not take place, as far as nothing else covers them. */
export async function takeBackPack(db: SupabaseClient, orderId: string) {
  const [row] = await must(db.from("live_lesson_credits").update({ refunded_at: new Date().toISOString() }).eq("order_id", orderId).is("refunded_at", null).select("user_id"));
  if (!row) return;
  const now = new Date().toISOString();
  const missing = -Number(await must(db.rpc("lesson_credits_left", { p_user_id: row.user_id })));
  if (missing <= 0) return;
  const coming = await must(db.from("live_lessons").select("id").eq("user_id", row.user_id).eq("kind", "credit").in("status", COUNTS).or(`status.neq.booked,starts_at.gt.${now}`).order("starts_at", { ascending: false }).limit(missing));
  if (!coming.length) return;
  await tellCancelled(db, await must(db.from("live_lessons").update({ status: "cancelled", updated_at: now }).in("id", coming.map(({ id }) => id)).in("status", COUNTS).select("*")));
}

/** The team gives lessons, such as a free first class, or takes some away again after a mistake. */
export async function giveCredits(db: SupabaseClient, userId: string, lessons: number, note: string) {
  if (lessons < 0 && Number(await must(db.rpc("lesson_credits_left", { p_user_id: userId }))) + lessons < 0) throw new LessonError("The student does not have that many lessons left.");
  await must(db.from("live_lesson_credits").insert({ user_id: userId, lessons, source: "given", note }).select("id"));
}

/** The payment has arrived. Safe to call again: the thank-you page and the payment company both come here. */
export async function bookPaidLesson(db: SupabaseClient, id: string, orderId: string) {
  const lesson = await lessonById(db, id);
  if (lesson.order_id === orderId) return;
  const paid = { order_id: orderId, paid_at: new Date().toISOString(), pay_until: null };
  if (lesson.order_id) {
    console.error("A lesson was paid twice. The second payment needs a refund:", id, orderId);
    return;
  }
  try {
    // The money can arrive after the time was given free. When nobody took the time, it is still theirs.
    const inTime = Date.parse(lesson.starts_at) > Date.now();
    if (inTime) return await book(db, await change(db, id, ["accepted", "cancelled"], { ...paid, status: "booked" }));
  } catch (error) {
    if (!(error instanceof LessonError)) throw error;
    if ((await lessonById(db, id)).order_id === orderId) return;
  }
  await news(db, "moving", await change(db, id, ["accepted", "cancelled"], { ...paid, status: "moving" }));
}

/** The money went back, so the lesson does not take place. */
export async function cancelRefundedLesson(db: SupabaseClient, orderId: string) {
  const now = new Date().toISOString();
  const { data } = await db.from("live_lessons").update({ status: "cancelled", updated_at: now }).eq("order_id", orderId).in("status", ["booked", "moving", "offered"]).or(`status.neq.booked,ends_at.gt.${now}`).select("*");
  await tellCancelled(db, data);
}

/** Level 2 is closed again, so its included lessons do not take place. Lessons that are over stay as they are. */
export async function cancelIncludedLessons(db: SupabaseClient, userId: string) {
  const now = new Date().toISOString();
  const { data } = await db.from("live_lessons").update({ status: "cancelled", updated_at: now }).eq("user_id", userId).eq("kind", "included").in("status", HOLDS.concat("moving")).or(`status.neq.booked,ends_at.gt.${now}`).select("*");
  await tellCancelled(db, data);
}

async function tellCancelled(db: SupabaseClient, rows: unknown[] | null) {
  for (const lesson of (rows ?? []) as Lesson[]) {
    if (lesson.zoom_id && zoomConnected()) await deleteZoomMeeting(lesson.zoom_id).catch((error) => console.error("Zoom meeting:", error));
    await news(db, "cancelled", lesson).catch((error) => console.error("Lesson email:", error));
  }
}

const lessonsOfStudents = async (db: SupabaseClient, userIds: string[]) =>
  (await Promise.all(Array.from({ length: Math.ceil(userIds.length / 100) }, (_, part) => must(db.from("live_lessons").select("*").in("user_id", userIds.slice(part * 100, part * 100 + 100)).limit(1000))))).flat() as unknown as Lesson[];

/** Everything for the panel: free times, lessons with the names, and messages. A teacher gets only what is theirs. */
export async function teacherLessons(db: SupabaseClient, scope: Scope) {
  await letGo(db);
  const since = new Date(Date.now() - 7 * 24 * HOUR).toISOString();
  const all = scope === "all";
  const teachers = await teachersOf(db);
  const me = all ? teachers.find(({ is_main }) => is_main) : teachers.find(({ id }) => id === scope.teacherId);
  // Every read stays inside these teachers, so a new kind of row cannot slip past the scope.
  const ids = (all ? teachers : me ? [me] : []).map(({ id }) => id);
  const [times, lessons, messages] = await Promise.all([
    must(db.from("live_lesson_times").select("teacher_id,starts_at").in("teacher_id", ids).gt("starts_at", since).order("starts_at").limit(1000)),
    must(db.from("live_lessons").select("*").in("teacher_id", ids).order("starts_at", { ascending: false }).limit(500)),
    must(db.from("live_lesson_messages").select("*").in("teacher_id", ids).order("id", { ascending: false }).limit(500)),
  ]);
  const rows = lessons as unknown as Lesson[];
  const talk = (messages as unknown as Message[]).reverse();
  const known = [...rows, ...talk].map(({ user_id }) => user_id);
  // The owner may write to every student. A teacher sees only the students they have to do with.
  const enrolled = await must(all ? db.from("course_enrollments").select("user_id,course_id").eq("status", "active").limit(5000) : db.from("course_enrollments").select("user_id,course_id").eq("status", "active").in("user_id", [...new Set(known)]));
  const students = new Set([...known, ...enrolled.filter(({ course_id }) => mayAskForLessons([course_id])).map(({ user_id }) => user_id as string)]);
  const [people, credits, files, emails] = await Promise.all([
    studentPeople(db, [...students]),
    // In parts, because the ids travel in the address of the request.
    Promise.all(Array.from({ length: Math.ceil(students.size / 100) }, (_, part) => creditsOf(db, [...students].slice(part * 100, part * 100 + 100)))).then((parts) => parts.flat()),
    must(db.from("live_lesson_files").select("*").in("teacher_id", ids).eq("ready", true).order("created_at", { ascending: false }).limit(500)) as Promise<unknown> as Promise<HomeworkFile[]>,
    rows.length ? must(db.from("live_lesson_emails").select("id,lesson_id,news,state,created_at,sent_at").eq("to_student", true).in("lesson_id", rows.slice(0, 100).map(({ id }) => id)).order("created_at", { ascending: false }).limit(500)) : [],
  ]);
  // A student can have lessons with several teachers, and the number they have left counts all of them.
  const everyLesson = all ? rows : await lessonsOfStudents(db, [...students]);
  const standingOf = (id: string) => standing(enrolled.filter(({ user_id }) => user_id === id).map(({ course_id }) => course_id as string), credits.filter(({ user_id }) => user_id === id), everyLesson.filter(({ user_id }) => user_id === id));
  return {
    minutes: LIVE_LESSON.minutes,
    price: LIVE_LESSON.priceEUR,
    all,
    me: me?.id ?? "",
    teachers: (all ? teachers : teachers.filter(({ id }) => id === me?.id)).map(({ id, name, teaches, email, zoom_url, is_main, active, auto_book }) => ({ id, name, teaches, email, room: zoom_url, main: is_main, active, auto: auto_book, zoom: is_main && zoomConnected() })),
    times: times.map(({ teacher_id, starts_at }) => ({ teacher: teacher_id as string, at: new Date(starts_at).toISOString() })),
    lessons: rows.map(({ id, user_id, teacher_id, starts_at, ends_at, kind, status, note, reply, zone, pay_until, paid_at, zoom_url, homework, homework_done, completed_at, feedback, goal, files: given, record_ok, recording_state, recording_url, recording_pass, recording_until }) => ({ id, user_id, teacher_id, starts_at, ends_at, kind, status, note, reply, zone, pay_until, paid: Boolean(paid_at), zoom_url, homework, homework_done, completed_at, feedback, goal, files: given, record_ok, recording: recordingOf({ recording_state, recording_until }), recording_url, recording_pass, recording_until })),
    files: files.filter(({ hidden }) => !hidden).map(({ id, teacher_id, name, type, size }) => ({ id, teacher_id, name, type, size })),
    emails,
    messages: talk,
    students: [...students].map((id) => ({ id, name: people.get(id)?.name ?? "Student", email: people.get(id)?.email ?? "", ...standingOf(id) })),
  };
}

export async function setTimes(db: SupabaseClient, teacher_id: string, add: string[], remove: string[]) {
  await teacherById(db, teacher_id);
  if (remove.length) await must(db.from("live_lesson_times").delete().eq("teacher_id", teacher_id).in("starts_at", remove).select("starts_at"));
  const coming = add.filter((iso) => Date.parse(iso) > Date.now());
  if (coming.length) await must(db.from("live_lesson_times").upsert(coming.map((starts_at) => ({ teacher_id, starts_at })), { onConflict: "teacher_id,starts_at", ignoreDuplicates: true }).select("starts_at"));
}

/** Only the owner: a new teacher, or other words, email or an end for one who teaches already. The main teacher always stays. */
export async function saveTeacher(db: SupabaseClient, teacher: Pick<Teacher, "id" | "name" | "teaches" | "email" | "active"> & { auto_book?: boolean }) {
  const old = (await teachersOf(db)).find(({ id }) => id === teacher.id);
  if (!old && !teacher.email) throw new LessonError("Please write the teacher's email, so that requests reach them.");
  await must(db.from("live_teachers").upsert({ ...teacher, active: old?.is_main || teacher.active }).select("id"));
}

export async function acceptLesson(db: SupabaseClient, scope: Scope, id: string, reply: string) {
  await letGo(db);
  const lesson = await lessonById(db, id);
  const next = await change(db, id, ["asked"], { ...agreed(lesson), reply });
  if (next.status === "booked") return book(db, next, by(scope));
  await news(db, "accepted", next, by(scope));
}

/** Another time for a request, for a lesson without a time, or for a booked one. The student says yes or no. */
export async function offerTime(db: SupabaseClient, scope: Scope, id: string, startsAt: string, reply: string) {
  if (!(Date.parse(startsAt) > Date.now() + HOUR)) throw new LessonError("Please choose a time that is still to come.");
  const ends_at = new Date(Date.parse(startsAt) + LIVE_LESSON.minutes * 60_000).toISOString();
  const old = await lessonById(db, id);
  await news(db, "offered", await change(db, id, ["asked", "offered", "moving", "booked"], { status: "offered", starts_at: startsAt, ends_at, reply, pay_until: null, reminded_for: null, reminded_hour_for: null }), { ...by(scope), before: old.status === "booked" ? old.starts_at : undefined });
}

/** No to a request. A lesson that is paid or included stays with the student and waits for a new time. */
export async function declineLesson(db: SupabaseClient, scope: Scope, id: string, reply: string) {
  const lesson = await lessonById(db, id);
  if (["booked", "moving"].includes(lesson.status) || lesson.paid_at) {
    if (Date.parse(lesson.starts_at) < Date.now()) throw new LessonError("This lesson has started already.");
    return news(db, "moving", await change(db, id, ["booked", "offered"], { status: "moving", reply }), by(scope));
  }
  await news(db, "declined", await change(db, id, ["asked", "offered", "accepted"], { status: "declined", reply }), by(scope));
}

export async function setZoomLink(db: SupabaseClient, scope: Scope, id: string, zoom_url: string) {
  await news(db, "zoom", await change(db, id, ["booked"], { zoom_url, zoom_id: null }), by(scope));
}
/** Booked lessons that still wait for a link get the new room at once, and their students hear of it. */
export async function setRoom(db: SupabaseClient, scope: Scope, teacherId: string, zoom_url: string) {
  await must(db.from("live_teachers").update({ zoom_url }).eq("id", teacherId).select("id"));
  if (!zoom_url) return;
  const now = new Date().toISOString();
  const waiting = await must(db.from("live_lessons").update({ zoom_url, updated_at: now }).eq("teacher_id", teacherId).eq("status", "booked").is("zoom_url", null).gt("ends_at", now).select("*"));
  for (const lesson of waiting as unknown as Lesson[]) await news(db, "zoom", lesson, by(scope));
}

/** Everything after a lesson in one step: feedback, what to practise, a goal and files. The student gets one email with all of it. */
export async function completeLesson(db: SupabaseClient, scope: Scope, id: string, work: { lines: string[]; feedback: string; goal: string; files: string[] }) {
  const lesson = await lessonById(db, id);
  if (Date.parse(lesson.starts_at) > Date.now()) throw new LessonError("This lesson has not started yet.");
  const files = await filesById(db, work.files);
  if (files.length !== new Set(work.files).size || files.some((file) => file.teacher_id !== lesson.teacher_id)) throw new LessonError("One of the files is not there any more. Please choose again.");
  // The ticks of the student stay as long as the lines are the same.
  const same = JSON.stringify(work.lines) === JSON.stringify(lesson.homework);
  const done = await change(db, id, ["booked"], { homework: work.lines, feedback: work.feedback, goal: work.goal, files: files.map((file) => file.id), completed_at: lesson.completed_at ?? new Date().toISOString(), ...(same ? {} : { homework_done: [] }) });
  await news(db, "homework", done, { ...by(scope), files });
  if (!lesson.completed_at) await tellWhenUsedUp(db, done);
}

/** Only for someone who had included lessons or a package, and only when nothing is left or still to come. */
async function tellWhenUsedUp(db: SupabaseClient, lesson: Lesson) {
  if (lesson.kind === "paid") return;
  const [courses, credits, lessons] = await Promise.all([activeCourses(db, lesson.user_id), creditsOf(db, [lesson.user_id]), lessonsOfStudents(db, [lesson.user_id])]);
  const { left, reserved } = standing(courses, credits, lessons);
  if (!left && !reserved) await news(db, "used_up", lesson);
}

const HOMEWORK_TYPES: Record<string, string> = { "application/pdf": "pdf", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/wav": "wav", "audio/x-wav": "wav" };
const MAX_FILE = 25 * 1024 * 1024;
/** The place for a new file of the library. The browser then sends the file there directly. */
export async function startFile(db: SupabaseClient, teacherId: string, file: { name: string; type: string; size: number }) {
  await teacherById(db, teacherId);
  const ending = HOMEWORK_TYPES[file.type];
  if (!ending) throw new LessonError("Please choose a PDF or an audio file (MP3, M4A or WAV).");
  if (file.size > MAX_FILE) throw new LessonError("This file is larger than 25 MB. Please make it smaller.");
  const upload = await signedUpload(db, HOMEWORK_BUCKET, `${teacherId}/${crypto.randomUUID()}-${sanitizePdfFileBaseName(file.name)}.${ending}`);
  if (!upload) throw new Error("No place for the homework file.");
  const row = await must(db.from("live_lesson_files").insert({ teacher_id: teacherId, name: file.name.slice(0, 160), path: upload.path, type: file.type, size: file.size }).select("id"));
  return { id: row[0].id as string, url: upload.uploadUrl };
}
export async function finishFile(db: SupabaseClient, scope: Scope, id: string) {
  const row = (await must(db.from("live_lesson_files").select("*").eq("id", id).maybeSingle())) as unknown as HomeworkFile | null;
  if (!row || (scope !== "all" && row.teacher_id !== scope.teacherId)) throw new LessonError(NOT_ANY_MORE);
  const arrived = await uploadedFile(db, HOMEWORK_BUCKET, row.path);
  if (!arrived?.size || arrived.size > MAX_FILE) throw new LessonError("The file did not arrive. Please try again.");
  await must(db.from("live_lesson_files").update({ ready: true, size: arrived.size }).eq("id", id).select("id"));
}
/** Out of the library. Students who have the file already keep it. */
export async function hideFile(db: SupabaseClient, scope: Scope, id: string) {
  const query = db.from("live_lesson_files").update({ hidden: true }).eq("id", id);
  await must((scope === "all" ? query : query.eq("teacher_id", scope.teacherId)).select("id"));
}

/** Opens a homework file or a recording, only for the student of this lesson. */
export async function studentLink(db: SupabaseClient, userId: string, id: string, fileId?: string) {
  const lesson = await lessonById(db, id, userId);
  if (!fileId) return recordingOf(lesson) === "ready" ? lesson.recording_url : null;
  const [file] = lesson.files.includes(fileId) ? await filesById(db, [fileId]) : [];
  if (!file) return null;
  const { data } = await db.storage.from(HOMEWORK_BUCKET).createSignedUrl(file.path, 300, file.type.startsWith("audio/") ? undefined : { download: file.name });
  return data?.signedUrl ?? null;
}
/** The calendar file of a booked lesson. */
export async function studentCalendar(db: SupabaseClient, userId: string, id: string) {
  const lesson = await lessonById(db, id, userId);
  return lesson.status === "booked" ? lessonCalendar(lesson, `Lesson with ${(await teacherById(db, lesson.teacher_id)).name}, Just Prem`) : null;
}

const recordingUntil = () => new Date(Date.now() + RECORDING_DAYS * 24 * HOUR).toISOString();
/** By hand in the panel, when Zoom did not send it or the teacher used another room. An empty link takes the recording away. */
export async function setRecording(db: SupabaseClient, scope: Scope, id: string, link: string, pass: string) {
  const lesson = await lessonById(db, id);
  if (link && Date.parse(lesson.starts_at) > Date.now()) throw new LessonError("This lesson has not started yet.");
  const next = await change(db, id, ["booked"], link ? { recording_state: "ready", recording_url: link, recording_pass: pass || null, recording_until: recordingUntil() } : { recording_state: "none", recording_url: null, recording_pass: null, recording_until: null });
  if (link && link !== lesson.recording_url) await news(db, "recording", next, by(scope));
}

export type ZoomNews = { event: string; id: string; duration?: number; share_url?: string; pass?: string };
/** What Zoom tells us about a meeting. A lesson without the student's yes to a recording never gets one from here. */
export async function zoomSays(db: SupabaseClient, { event, id, duration = 0, share_url, pass }: ZoomNews) {
  const lesson = (await must(db.from("live_lessons").select("*").eq("zoom_id", id).eq("status", "booked").eq("record_ok", true).maybeSingle())) as unknown as Lesson | null;
  if (!lesson) return;
  // The teacher may open the room early to try it. Only the lesson itself counts.
  if (event === "meeting.ended") {
    if (Date.now() > Date.parse(lesson.starts_at)) await must(db.from("live_lessons").update({ recording_state: "processing" }).eq("id", lesson.id).eq("recording_state", "none").select("id"));
  } else if (event === "recording.completed" && share_url) {
    // Somebody left and came back: Zoom then makes two recordings, and the longer one is the lesson.
    if (lesson.recording_state === "ready" && (lesson.recording_minutes ?? Infinity) >= duration) return;
    const next = await change(db, lesson.id, ["booked"], { recording_state: "ready", recording_url: share_url, recording_pass: pass || null, recording_minutes: duration, recording_until: recordingUntil() });
    if (lesson.recording_state !== "ready") await news(db, "recording", next);
  }
}

/** Sends one email of a lesson again. */
export async function sendAgain(db: SupabaseClient, scope: Scope, emailId: string) {
  const [email] = await must(db.from("live_lesson_emails").select("lesson_id").eq("id", emailId));
  if (!email?.lesson_id) throw new LessonError(NOT_ANY_MORE);
  await ownLesson(db, scope, email.lesson_id as string);
  if (!(await resendLessonEmail(db, emailId))) throw new LessonError("The email could not be sent. Please try again later.");
}

export async function giveHomework(db: SupabaseClient, id: string, homework: string[]) {
  await news(db, "homework", await change(db, id, ["booked"], { homework, homework_done: [] }));
}

/** The daily run looks 30 hours ahead, so without the clock a reminder still comes at least 6 hours before the lesson. */
const REMIND = { tomorrow: { hours: 24, column: "reminded_for" }, soon: { hours: 70 / 60, column: "reminded_hour_for" } } as const;
/** Every lesson of the next hours gets its reminder, once for each time it has. */
export async function remindOfLessons(db: SupabaseClient, kind: keyof typeof REMIND = "tomorrow", hours: number = REMIND[kind].hours, now = Date.now()) {
  await letGo(db);
  const { column } = REMIND[kind];
  const lessons = (await must(
    db.from("live_lessons").select("*").eq("status", "booked").gt("starts_at", new Date(now).toISOString()).lte("starts_at", new Date(now + hours * HOUR).toISOString()).limit(50),
  )) as unknown as (Lesson & Record<"reminded_for" | "reminded_hour_for", string | null>)[];
  let sent = 0;
  for (const lesson of lessons) {
    // Whoever marks the lesson first sends the email, so the clock and the daily run never both do.
    const was = lesson[column];
    if (was && Date.parse(was) === Date.parse(lesson.starts_at)) continue;
    const mark = db.from("live_lessons").update({ [column]: lesson.starts_at }).eq("id", lesson.id).eq("starts_at", lesson.starts_at);
    const mine = await must((was ? mark.eq(column, was) : mark.is(column, null)).select("id"));
    if (!mine.length) continue;
    await news(db, kind, lesson);
    sent += 1;
  }
  return sent;
}
