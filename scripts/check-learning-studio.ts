/**
 * Lesson packages, booking, moving, recordings, homework and emails, with the real code and a real test database.
 * Never run it against the live database. It needs PostgREST on a Postgres that has supabase_live_lessons.sql and supabase_learning_studio.sql.
 * Run: TEST_POSTGREST=http://localhost:5545 npx tsx scripts/check-learning-studio.ts
 */
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";

const REST = process.env.TEST_POSTGREST ?? "";
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(REST)) throw new Error("Set TEST_POSTGREST to a test database on this computer.");
const HOUR = 3_600_000;
const mails: { to: string; subject: string; text: string; attachments?: { filename: string }[] }[] = [];
let mailWorks = true;
const files = new Map<string, Buffer>();

/** Passes the database through, and stands in for the file storage and for Resend. */
const server = createServer(async (request, response) => {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  const body = Buffer.concat(parts), path = request.url!;
  const send = (status: number, value: unknown) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(value)); };
  if (path.startsWith("/rest/v1")) {
    const headers = Object.fromEntries(["content-type", "prefer", "accept", "range", "content-profile", "accept-profile"].flatMap((name) => (request.headers[name] ? [[name, String(request.headers[name])]] : [])));
    const answer = await fetch(REST + path.slice(8), { method: request.method, headers, ...(body.length ? { body } : {}) });
    response.writeHead(answer.status, Object.fromEntries([...answer.headers].filter(([name]) => !["content-encoding", "transfer-encoding", "content-length"].includes(name))));
    return void response.end(Buffer.from(await answer.arrayBuffer()));
  }
  if (path.startsWith("/emails")) {
    if (!mailWorks) return send(500, { name: "application_error", message: "down", statusCode: 500 });
    mails.push(JSON.parse(body.toString()));
    return send(200, { id: randomUUID() });
  }
  const file = /^\/storage\/v1\/object\/(upload\/sign|sign|info)?\/?lesson-homework\/([^?]+)/.exec(path);
  if (file) {
    const key = decodeURIComponent(file[2]);
    if (file[1] === "upload/sign") return send(200, { url: `/object/upload/sign/lesson-homework/${key}?token=t` });
    if (file[1] === "sign") return send(200, { signedURL: `/object/sign/lesson-homework/${key}?token=t` });
    const found = files.get(key);
    if (!found) return send(404, { message: "not found" });
    if (file[1] === "info") return send(200, { id: "x", name: key, size: found.length, content_type: "application/pdf" });
    response.writeHead(200, { "content-type": "application/pdf" });
    return void response.end(found);
  }
  send(404, { message: path });
});

async function main() {
  await new Promise<void>((done) => server.listen(0, done));
  const url = `http://localhost:${(server.address() as { port: number }).port}`;
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pretend", SUPABASE_SECRET_KEY: "pretend", RESEND_API_KEY: "re_pretend", RESEND_BASE_URL: url, SMTP_HOST: "", SMTP_USER: "", SMTP_PASSWORD: "", ZOOM_ACCOUNT_ID: "a", ZOOM_CLIENT_ID: "b", ZOOM_CLIENT_SECRET: "c", ZOOM_WEBHOOK_SECRET: "zoom-word", NEXT_PUBLIC_LIVE_LESSONS: "on" });
  // Zoom itself.
  const zoomCalls: { method: string; path: string; body: { settings?: { auto_recording?: string }; start_time?: string } }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const address = String(input instanceof Request ? input.url : input);
    if (address.startsWith("https://zoom.us/oauth")) return Response.json({ access_token: "t" });
    if (address.startsWith("https://api.zoom.us/v2")) {
      zoomCalls.push({ method: init!.method!, path: address.slice(22), body: JSON.parse(String(init!.body ?? "{}")) });
      return init!.method === "POST" ? Response.json({ id: 80000 + zoomCalls.length, join_url: `https://zoom.us/j/${80000 + zoomCalls.length}` }) : new Response(null, { status: 204 });
    }
    return realFetch(input, init);
  };
  const { createSupabaseAdminClient } = await import("../src/lib/supabase/server");
  const L = await import("../src/lib/academy/liveLessons");
  const { retryLessonEmails } = await import("../src/lib/academy/lessonOutbox");
  const { openOrder, refundOrder } = await import("../src/lib/academy/orders");
  const zoomRoute = await import("../src/app/api/webhooks/zoom/route");
  const db = createSupabaseAdminClient()!;
  const ok = async <T,>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => { const { data, error } = await query; assert.equal(error, null); return data; };
  const L1 = ["recorded-bhakti-foundation"], L2 = ["2-months-bhakti-foundation"];
  const { execSync } = await import("node:child_process");
  const sql = (text: string) => execSync(process.env.TEST_PSQL ?? "psql -h /tmp -p 5544 -U postgres -Atq", { input: text }).toString().trim();
  const student = async (name: string, courses: string[]) => {
    const id = sql(`insert into auth.users(email) values ('${name}@example.com') returning id`);
    await ok(db.from("profiles").insert({ id, full_name: name, email: `${name}@example.com` }));
    if (courses.length) await ok(db.from("course_enrollments").insert(courses.map((course_id) => ({ user_id: id, course_id }))));
    return id;
  };
  // Times on whole hours, 100 hours from now and later, two hours apart.
  const base = Math.ceil(Date.now() / HOUR) * HOUR + 100 * HOUR;
  const time = (n: number) => new Date(base + n * 2 * HOUR).toISOString();
  await L.setTimes(db, "main", Array.from({ length: 30 }, (_, n) => time(n)), []);
  const ask = (user: string, courses: string[], n: number, record = false) => L.askForLesson(db, user, courses, { teacherId: "main", startsAt: time(n), note: "", zone: "Europe/Madrid", record });
  const page = (user: string, courses: string[]) => L.studentLessons(db, user, courses);
  const stats = async (user: string, courses: string[]) => { const { completed, reserved, left, total } = (await page(user, courses)).stats; return [completed, reserved, left, total]; };
  /** Puts a booked lesson into the past, as if it had taken place. */
  const past = async (id: string, hoursAgo: number) => ok(db.from("live_lessons").update({ starts_at: new Date(Date.now() - hoursAgo * HOUR).toISOString(), ends_at: new Date(Date.now() - hoursAgo * HOUR + 1.5 * HOUR).toISOString() }).eq("id", id));
  const refused = (work: Promise<unknown>, words: RegExp) => assert.rejects(work, (error: Error) => error instanceof L.LessonError && words.test(error.message));

  // ---- A package of five, exactly as in the table of the plan ----
  const carla = await student("carla", L1), lucia = await student("lucia", L1);
  const bought = await L.startPackPayment(db, { id: carla, email: "carla@example.com", name: "Carla" }, L1, "live-lessons-5", "paypal", false);
  assert.equal(bought.total, 250);
  await refused(L.startPackPayment(db, { id: carla, email: "carla@example.com", name: "Carla" }, L1, "live-lessons-5", "upi", false), /rupees/);
  await refused(L.startPackPayment(db, { id: carla, email: "carla@example.com", name: "Carla" }, L1, "live-lessons-99", "paypal", false), /package/);
  await refused(L.startPackPayment(db, { id: carla, email: "carla@example.com", name: "Carla" }, [], "live-lessons-5", "paypal", false), /students/);
  assert.deepEqual(await stats(carla, L1), [0, 0, 0, 0], "nothing before the payment");
  const { order_id: order } = (await ok(db.from("checkout_policy_acceptances").select("order_id").eq("id", bought.consentId).single())) as { order_id: string };
  await ok(db.from("checkout_orders").update({ payment_status: "paid" }).eq("id", order));
  await Promise.all([openOrder(db, order), openOrder(db, order)]);
  await openOrder(db, order);
  assert.deepEqual(await stats(carla, L1), [0, 0, 5, 5], "five lessons, although the payment was reported three times");

  await ask(carla, L1, 0, true);
  assert.deepEqual(await stats(carla, L1), [0, 1, 4, 5]);
  const first = (await page(carla, L1)).lessons[0];
  assert.equal(first.status, "booked", "booked at once");
  assert.match(first.zoom_url!, /zoom\.us/);
  assert.equal(zoomCalls.at(-1)!.body.settings!.auto_recording, "cloud", "recorded, because she agreed");
  assert(mails.some(({ to, subject }) => to === "carla@example.com" && /^Your lesson is booked/.test(subject)));
  assert(mails.find(({ to, subject }) => to === "carla@example.com" && /^Your lesson is booked/.test(subject))!.attachments![0].filename === "lesson.ics");
  await past(first.id, 3);
  await ask(carla, L1, 1);
  assert.equal(zoomCalls.at(-1)!.body.settings!.auto_recording, "none", "not recorded without a yes");
  const second = (await page(carla, L1)).lessons.find(({ id }) => id !== first.id)!;
  await past(second.id, 5);
  assert.deepEqual(await stats(carla, L1), [2, 0, 3, 5]);
  await ask(carla, L1, 2);
  assert.deepEqual(await stats(carla, L1), [2, 1, 2, 5], "2 available and 1 reserved");
  const third = (await page(carla, L1)).lessons.find(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > Date.now())!;

  // ---- Moving and cancelling ----
  await L.moveLesson(db, carla, third.id, time(3));
  assert.deepEqual(await stats(carla, L1), [2, 1, 2, 5], "moving takes no second lesson");
  assert.equal(zoomCalls.at(-1)!.method, "PATCH");
  assert(mails.some(({ to, subject }) => to === "carla@example.com" && /new time/.test(subject)));
  await refused(L.moveLesson(db, lucia, third.id, time(4)), /changed in the meantime/);
  await refused(L.callOff(db, lucia, third.id), /changed in the meantime/);
  await L.callOff(db, carla, third.id);
  await refused(L.callOff(db, carla, third.id), /changed in the meantime/);
  assert.deepEqual(await stats(carla, L1), [2, 0, 3, 5], "3 available again, once");
  assert.equal(zoomCalls.at(-1)!.method, "DELETE");
  await ask(carla, L1, 5);
  const late = (await page(carla, L1)).lessons.find(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > Date.now())!;
  await past(late.id, -20);
  await refused(L.callOff(db, carla, late.id), /24 hours/);
  await refused(L.moveLesson(db, carla, late.id, time(6)), /24 hours/);
  await past(late.id, 8);

  // ---- Nobody books more than they have, also with ten requests at once ----
  await Promise.allSettled(Array.from({ length: 10 }, (_, n) => ask(carla, L1, 8 + n)));
  const taken = (await ok(db.from("live_lessons").select("kind,status").eq("user_id", carla))) as { kind: string; status: string }[];
  assert.equal(taken.filter(({ kind, status }) => kind === "credit" && status !== "cancelled").length, 5, "never more than five");
  assert(taken.filter(({ kind }) => kind === "paid").every(({ status }) => status === "accepted"), "all others wait for a payment");
  assert.equal((await stats(carla, L1))[2], 0);
  // Two students, one time.
  const two = await Promise.allSettled([ask(lucia, L1, 25), ask(await student("aditya", L2), L2, 25)]);
  assert.deepEqual(two.map(({ status }) => status).sort(), ["fulfilled", "rejected"]);
  // Level 2 brings four lessons, and no more.
  const mira = await student("mira", L2);
  await ask(mira, L2, 19);
  assert.deepEqual(await stats(mira, L2), [0, 1, 3, 4]);

  // ---- Zoom tells about the recording ----
  const zoomId = sql(`select zoom_id from live_lessons where id='${first.id}'`), silent = sql(`select zoom_id from live_lessons where id='${second.id}'`);
  const zoom = (body: unknown, word = "zoom-word", age = 0) => {
    const raw = JSON.stringify(body), stamp = String(Math.floor(Date.now() / 1000) - age);
    return zoomRoute.POST(new Request("http://x/api/webhooks/zoom", { method: "POST", body: raw, headers: { "x-zm-request-timestamp": stamp, "x-zm-signature": `v0=${createHmac("sha256", word).update(`v0:${stamp}:${raw}`).digest("hex")}` } }));
  };
  const ready = (id: string, duration: number, share: string) => ({ event: "recording.completed", payload: { object: { id: Number(id), duration, share_url: share, password: "pw1" } } });
  assert.equal((await zoom(ready(zoomId, 80, "https://zoom.us/rec/x"), "wrong")).status, 401);
  assert.equal((await zoom(ready(zoomId, 80, "https://zoom.us/rec/x"), "zoom-word", 900)).status, 401, "an old message is not taken");
  assert.deepEqual(await (await zoom({ event: "endpoint.url_validation", payload: { plainToken: "abc" } })).json(), { plainToken: "abc", encryptedToken: createHmac("sha256", "zoom-word").update("abc").digest("hex") });
  await zoom({ event: "meeting.ended", payload: { object: { id: zoomId } } });
  const shown = async (id: string) => (await page(carla, L1)).lessons.find((lesson) => lesson.id === id)!;
  assert.equal((await shown(first.id)).recording, "processing");
  assert.equal((await zoom(ready(zoomId, 80, "https://zoom.us/rec/long"))).status, 200);
  await zoom(ready(zoomId, 3, "https://zoom.us/rec/short"));
  await zoom(ready(zoomId, 80, "https://zoom.us/rec/long"));
  assert.equal(mails.filter(({ subject }) => /recording is ready/.test(subject)).length, 1, "one email about it");
  assert.equal((await shown(first.id)).recording, "ready");
  assert(!JSON.stringify(await page(carla, L1)).includes("/rec/"), "the link does not travel with the page");
  assert.equal(await L.studentLink(db, carla, first.id), "https://zoom.us/rec/long");
  await refused(L.studentLink(db, lucia, first.id), /changed/);
  await zoom(ready(silent, 80, "https://zoom.us/rec/secret"));
  assert.equal((await shown(second.id)).recording, "none", "no recording without a yes");
  await ok(db.from("live_lessons").update({ recording_until: new Date(Date.now() - 1000).toISOString() }).eq("id", first.id));
  assert.equal((await shown(first.id)).recording, "gone");
  assert.equal(await L.studentLink(db, carla, first.id), null, "after 90 days it is closed");

  // ---- Homework with files, in one step ----
  await refused(L.startFile(db, "main", { name: "a.exe", type: "application/octet-stream", size: 5 }), /PDF/);
  await refused(L.startFile(db, "main", { name: "a.pdf", type: "application/pdf", size: 30 * 1024 * 1024 }), /25 MB/);
  const upload = await L.startFile(db, "main", { name: "Sargam daily practice.pdf", type: "application/pdf", size: 9 });
  await refused(L.finishFile(db, "all", upload.id), /did not arrive/);
  await refused(L.completeLesson(db, "all", first.id, { lines: ["Sargam"], feedback: "", goal: "", files: [upload.id] }), /files/);
  files.set(sql(`select path from live_lesson_files where id='${upload.id}'`), Buffer.from("%PDF-1.4x"));
  await L.finishFile(db, "all", upload.id);
  await refused(L.hideFile(db, { teacherId: "other" }, upload.id).then(() => L.completeLesson(db, "all", first.id, { lines: ["x"], feedback: "", goal: "", files: [randomUUID()] })), /files/);
  await L.completeLesson(db, "all", first.id, { lines: ["Sargam, ten minutes", "C and F chords"], feedback: "Your left hand is softer now.", goal: "Play without looking", files: [upload.id] });
  const homework = mails.find(({ subject }) => /homework/.test(subject))!;
  assert(homework.to === "carla@example.com" && ["left hand", "Sargam, ten", "without looking"].every((words) => homework.text.includes(words)) && homework.attachments?.[0].filename === "Sargam daily practice.pdf");
  assert.deepEqual((await shown(first.id)).files, [{ id: upload.id, name: "Sargam daily practice.pdf", audio: false }]);
  assert.match((await L.studentLink(db, carla, first.id, upload.id))!, /sign\/lesson-homework/);
  await refused(L.studentLink(db, lucia, first.id, upload.id), /changed/);
  assert.equal(await L.studentLink(db, carla, first.id, randomUUID()), null);
  await L.tickHomework(db, carla, first.id, [0]);
  await L.completeLesson(db, "all", first.id, { lines: ["Sargam, ten minutes", "C and F chords"], feedback: "More", goal: "", files: [] });
  assert.deepEqual((await shown(first.id)).homework_done, [0], "the ticks stay when only the words change");
  const coming = (await page(carla, L1)).lessons.find(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > Date.now())!;
  await refused(L.completeLesson(db, "all", coming.id, { lines: ["x"], feedback: "", goal: "", files: [] }), /not started/);

  // ---- An email that fails goes out again, and the last lesson is told ----
  await ok(db.from("live_lessons").update({ status: "cancelled" }).eq("user_id", carla).eq("kind", "paid"));
  for (const lesson of (await page(carla, L1)).lessons.filter(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > Date.now())) await past(lesson.id, 200 + Date.parse(lesson.starts_at) % 97);
  assert.deepEqual(await stats(carla, L1), [5, 0, 0, 5]);
  mailWorks = false;
  await L.completeLesson(db, "all", second.id, { lines: ["Rest"], feedback: "", goal: "", files: [] });
  assert.equal(sql(`select count(*) from live_lesson_emails where state='failed'`), "2");
  assert.equal(await retryLessonEmails(db), 0, "not again within minutes");
  mailWorks = true;
  assert.equal(await retryLessonEmails(db, Date.now() + 10 * 60_000), 2);
  assert.equal(await retryLessonEmails(db, Date.now() + 10 * 60_000), 0);
  assert(mails.some(({ to, subject }) => to === "carla@example.com" && /used all your lessons/.test(subject)));
  const before = mails.length;
  await L.sendAgain(db, "all", sql(`select id from live_lesson_emails where lesson_id='${second.id}' and news='homework'`));
  assert.equal(mails.length, before + 1);

  // ---- Reminders ----
  const [next] = (await page(mira, L2)).lessons;
  await past(next.id, -1);
  await Promise.all([L.remindOfLessons(db, "soon"), L.remindOfLessons(db, "soon")]);
  await L.remindOfLessons(db, "tomorrow");
  await L.remindOfLessons(db, "tomorrow", 30);
  assert.equal(mails.filter(({ to, subject }) => to === "mira@example.com" && /about an hour/.test(subject)).length, 1);
  assert.equal(mails.filter(({ to, subject }) => to === "mira@example.com" && /^Your lesson: /.test(subject)).length, 1);

  // ---- The team gives lessons, and a refund ----
  await L.giveCredits(db, lucia, 1, "Free first class");
  await refused(L.giveCredits(db, lucia, -2, ""), /that many/);
  const open = (await stats(lucia, L1))[2];
  assert.equal(open, 1);
  await L.giveCredits(db, carla, 1, "");
  await ask(carla, L1, 27);
  assert.deepEqual(await stats(carla, L1), [5, 1, 0, 6]);
  await refundOrder(db, order);
  await refundOrder(db, order).catch(() => null);
  assert.deepEqual((await stats(carla, L1)).slice(1, 3), [0, 0], "after a refund the coming lesson does not take place");
  await ask(carla, L1, 28);
  assert.equal((await ok(db.from("live_lessons").select("kind").eq("user_id", carla).eq("starts_at", time(28)).single()) as { kind: string }).kind, "paid");

  // ---- A teacher who wants to say yes first ----
  await L.saveTeacher(db, { id: "main", name: "Shoorasena Das", teaches: "", email: "", active: true, auto_book: false });
  const asking = await student("tara", L2);
  await ask(asking, L2, 29);
  assert.equal((await page(asking, L2)).lessons[0].status, "asked");

  // ---- What the panel gets ----
  await L.saveTeacher(db, { id: "anup", name: "Anup", teaches: "Singing", email: "anup@example.com", active: true });
  const owner = await L.teacherLessons(db, "all"), anup = await L.teacherLessons(db, { teacherId: "anup" });
  assert.equal(owner.students.find(({ id }) => id === carla)!.completed, 5);
  assert(owner.files.length === 1 && owner.emails.length > 0);
  assert(anup.lessons.length === 0 && anup.students.length === 0 && anup.files.length === 0 && anup.emails.length === 0, "a new teacher sees nothing of the others");
  await refused(L.sendAgain(db, { teacherId: "anup" }, owner.emails[0].id as string), /changed/);
  console.log(`All good, ${mails.length} emails`);
  process.exit(0);
}
main().catch((error) => { console.error(error); process.exit(1); });
