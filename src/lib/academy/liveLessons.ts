import type { SupabaseClient } from "@supabase/supabase-js";
import { DIGITAL_POLICY_VERSION } from "@/lib/academy/courseCheckout";
import { sendLessonMail, sendMessageMail, type LessonChange, type LessonForMail, type LessonNews, type Teacher } from "@/lib/academy/liveLessonMail";
import { usableZone } from "@/lib/lessonZones";
import { hasIncludedLessons, isLevel2, LESSON_TERMS, LEVEL_1_ID, LIVE_LESSON, LIVE_LESSON_ID } from "@/lib/coursePricing";
import { studentPeople } from "@/lib/student/studentPeople";
import { createZoomMeeting, deleteZoomMeeting, moveZoomMeeting, zoomConnected } from "@/lib/zoom";

export type LessonStatus = "asked" | "offered" | "accepted" | "booked" | "moving" | "declined" | "cancelled";
export type Lesson = LessonForMail & {
  user_id: string;
  teacher_id: string;
  status: LessonStatus;
  order_id: string | null;
  paid_at: string | null;
  zoom_id: string | null;
  homework: string[];
  homework_done: number[];
};
type Message = { id: number; user_id: string; teacher_id: string; from_teacher: boolean; body: string; created_at: string };

const HOUR = 3_600_000;
/** How long before a lesson a student can still ask for it. The database checks the same. */
const ASK_HOURS = 12;
const PAY_HOURS = 48;
const HOLDS: LessonStatus[] = ["asked", "offered", "accepted", "booked"];

/** A problem the person can do something about. Its words are shown as they are. */
export class LessonError extends Error {}
const TAKEN = "This time has just been taken. Please choose another one.";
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
const teachersOf = async (db: SupabaseClient) => (await must(db.from("live_teachers").select("id,name,teaches,email,zoom_url,is_main,active").order("is_main", { ascending: false }).order("name"))) as unknown as Teacher[];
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
  const result = await sendLessonMail(kind, lesson, person, teacher, how).catch((error) => ({ ok: false, errors: [String(error)] }));
  if (result && !result.ok) console.error("Lesson email:", kind, lesson.id, result.errors.join("; "));
};

/** Changes a lesson only while it is still in one of the states the change belongs to. */
async function change(db: SupabaseClient, id: string, from: LessonStatus[], values: Partial<Record<keyof Lesson | "reminded_for", unknown>>, userId?: string) {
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

const usedIncluded = (lessons: Lesson[]) => lessons.filter(({ kind, status }) => kind === "included" && !["declined", "cancelled", "accepted"].includes(status)).length;
const leftFor = (courseIds: string[], lessons: Lesson[]) => (hasIncludedLessons(courseIds) ? Math.max(0, LIVE_LESSON.includedInLevel2 - usedIncluded(lessons)) : 0);

export async function studentLessons(db: SupabaseClient, userId: string, courseIds: string[]) {
  await letGo(db);
  const teachers = await teachersOf(db);
  const open = teachers.filter(({ active }) => active);
  const [free, lessons, messages] = await Promise.all([
    freeTimes(db, open),
    must(db.from("live_lessons").select("*").eq("user_id", userId).order("starts_at", { ascending: false }).limit(200)),
    must(db.from("live_lesson_messages").select("*").eq("user_id", userId).order("id", { ascending: false }).limit(100)),
  ]);
  const own = lessons as unknown as Lesson[];
  return {
    // Someone who has stopped still has a name in old lessons.
    teachers: teachers.map(({ id, name, teaches, active }) => ({ id, name, teaches, active })),
    free,
    left: leftFor(courseIds, own),
    lessons: own.map(({ id, teacher_id, starts_at, ends_at, kind, status, note, reply, pay_until, zoom_url, homework, homework_done, paid_at }) => ({
      id, teacher_id, starts_at, ends_at, kind, status, note, reply, pay_until, zoom_url: status === "booked" ? zoom_url : null, homework, homework_done, paid: Boolean(paid_at),
    })),
    messages: (messages as unknown as Message[]).reverse().map(({ id, teacher_id, from_teacher, body, created_at }) => ({ id, teacher_id, from_teacher, body, created_at })),
  };
}
export type StudentLessons = Awaited<ReturnType<typeof studentLessons>>;

export async function askForLesson(db: SupabaseClient, userId: string, courseIds: string[], ask: { teacherId: string; startsAt: string; note: string; zone: string }) {
  if (!mayAskForLessons(courseIds)) throw new LessonError("Private lessons are for students of Level 1 and Level 2.");
  await letGo(db);
  const { data, error } = await db.rpc("ask_live_lesson", {
    p_user_id: userId, p_teacher_id: ask.teacherId, p_starts_at: ask.startsAt, p_minutes: LIVE_LESSON.minutes,
    p_included: hasIncludedLessons(courseIds) ? LIVE_LESSON.includedInLevel2 : 0, p_note: ask.note, p_zone: usableZone(ask.zone) || "Europe/Berlin",
  });
  if (error?.message.includes("not_free")) throw new LessonError(TAKEN);
  if (error?.message.includes("own_time")) throw new LessonError("You have another lesson at this time. Please choose another one.");
  if (error?.message.includes("too_many")) throw new LessonError("You have four open requests. Please wait for your teacher, or take one back.");
  if (error) throw new Error(`Live lessons: ${error.message}`);
  await news(db, "asked", await lessonById(db, data as string));
}

/** The lesson gets its Zoom link and both get their emails. A lesson that is booked already changes nothing. */
async function book(db: SupabaseClient, lesson: Lesson, how?: LessonChange) {
  const minutes = Math.round((Date.parse(lesson.ends_at) - Date.parse(lesson.starts_at)) / 60_000);
  let link: Pick<Lesson, "zoom_url" | "zoom_id"> | null = null;
  const teacher = await teacherById(db, lesson.teacher_id);
  // The connected Zoom account belongs to the main teacher. Everyone else uses their own room.
  const automatic = teacher.is_main && zoomConnected();
  try {
    if (lesson.zoom_id && automatic) await moveZoomMeeting(lesson.zoom_id, lesson.starts_at, minutes);
    else if (automatic) {
      const person = (await studentPeople(db, [lesson.user_id])).get(lesson.user_id);
      const meeting = await createZoomMeeting(`Lesson with ${person?.name ?? "a student"}`, lesson.starts_at, minutes);
      link = { zoom_url: meeting.url, zoom_id: meeting.id };
    }
  } catch (error) {
    console.error("Zoom meeting:", lesson.id, error);
  }
  if (!link && !lesson.zoom_url && teacher.zoom_url) link = { zoom_url: teacher.zoom_url, zoom_id: null };
  const booked = link ? await change(db, lesson.id, ["booked"], link) : lesson;
  await news(db, "booked", booked, how);
}

const payUntil = (startsAt: string) => {
  const end = Math.min(Date.now() + PAY_HOURS * HOUR, Date.parse(startsAt) - HOUR);
  if (end <= Date.now()) throw new LessonError("This time is too near to pay for it. Please choose another one.");
  return new Date(end).toISOString();
};
/** After a yes from both sides: booked when nothing is left to pay, or else waiting for the payment. */
const agreed = (lesson: Lesson) => (lesson.kind === "included" || lesson.paid_at ? { status: "booked", pay_until: null, reminded_for: null } : { status: "accepted", pay_until: payUntil(lesson.starts_at) });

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
  const people = await studentPeople(db, [...students]);
  return {
    minutes: LIVE_LESSON.minutes,
    price: LIVE_LESSON.priceEUR,
    all,
    me: me?.id ?? "",
    teachers: (all ? teachers : teachers.filter(({ id }) => id === me?.id)).map(({ id, name, teaches, email, zoom_url, is_main, active }) => ({ id, name, teaches, email, room: zoom_url, main: is_main, active, zoom: is_main && zoomConnected() })),
    times: times.map(({ teacher_id, starts_at }) => ({ teacher: teacher_id as string, at: new Date(starts_at).toISOString() })),
    lessons: rows.map(({ id, user_id, teacher_id, starts_at, ends_at, kind, status, note, reply, zone, pay_until, paid_at, zoom_url, homework, homework_done }) => ({ id, user_id, teacher_id, starts_at, ends_at, kind, status, note, reply, zone, pay_until, paid: Boolean(paid_at), zoom_url, homework, homework_done })),
    messages: talk,
    students: [...students].map((id) => ({ id, name: people.get(id)?.name ?? "Student", email: people.get(id)?.email ?? "" })),
  };
}

export async function setTimes(db: SupabaseClient, teacher_id: string, add: string[], remove: string[]) {
  await teacherById(db, teacher_id);
  if (remove.length) await must(db.from("live_lesson_times").delete().eq("teacher_id", teacher_id).in("starts_at", remove).select("starts_at"));
  const coming = add.filter((iso) => Date.parse(iso) > Date.now());
  if (coming.length) await must(db.from("live_lesson_times").upsert(coming.map((starts_at) => ({ teacher_id, starts_at })), { onConflict: "teacher_id,starts_at", ignoreDuplicates: true }).select("starts_at"));
}

/** Only the owner: a new teacher, or other words, email or an end for one who teaches already. The main teacher always stays. */
export async function saveTeacher(db: SupabaseClient, teacher: Pick<Teacher, "id" | "name" | "teaches" | "email" | "active">) {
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
  await news(db, "offered", await change(db, id, ["asked", "offered", "moving", "booked"], { status: "offered", starts_at: startsAt, ends_at, reply, pay_until: null }), { ...by(scope), before: old.status === "booked" ? old.starts_at : undefined });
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

export async function giveHomework(db: SupabaseClient, id: string, homework: string[]) {
  await news(db, "homework", await change(db, id, ["booked"], { homework, homework_done: [] }));
}

/** The reminder goes out once a day. With 30 hours it comes at least 6 hours before the lesson, and never only minutes before. */
const REMIND_HOURS = 30;
/** Every lesson of the next hours gets its reminder, once for each time it has. */
export async function remindOfLessons(db: SupabaseClient, now = Date.now()) {
  await letGo(db);
  const lessons = (await must(
    db.from("live_lessons").select("*").eq("status", "booked").gt("starts_at", new Date(now).toISOString()).lte("starts_at", new Date(now + REMIND_HOURS * HOUR).toISOString()).limit(50),
  )) as unknown as (Lesson & { reminded_for: string | null })[];
  let sent = 0;
  for (const lesson of lessons) {
    if (lesson.reminded_for && Date.parse(lesson.reminded_for) === Date.parse(lesson.starts_at)) continue;
    await must(db.from("live_lessons").update({ reminded_for: lesson.starts_at }).eq("id", lesson.id).select("id"));
    await news(db, "tomorrow", lesson);
    sent += 1;
  }
  return sent;
}
