import { NextResponse } from "next/server";
import { z } from "zod";
import { acceptLesson, completeLesson, declineLesson, finishFile, giveCredits, giveHomework, hideFile, knowsStudent, LessonError, offerTime, ownLesson, saveTeacher, sendAgain, setRecording, setRoom, startFile, setTimes, setZoomLink, teacherLessons, writeMessage, type Scope } from "@/lib/academy/liveLessons";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { panelPerson } from "@/lib/auth/panelPerson";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const id = z.uuid();
/** The owner says whose times, room or conversation it is. For a teacher it is always their own. */
const teacher = z.string().trim().min(1).max(80).optional();
const time = z.iso.datetime().transform((iso) => new Date(iso).toISOString());
const reply = z.string().trim().max(1000).default("");
const zoomLink = z.string().trim().max(500).regex(/^https:\/\/([a-z0-9-]+\.)*zoom\.us\//, "Please paste a link that starts with https:// and belongs to zoom.us.");
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("times"), teacher, add: z.array(time).max(200).default([]), remove: z.array(time).max(200).default([]) }),
  z.object({ action: z.literal("accept"), id, reply }),
  z.object({ action: z.literal("offer"), id, startsAt: time, reply }),
  z.object({ action: z.literal("decline"), id, reply }),
  z.object({ action: z.literal("zoom"), id, link: zoomLink }),
  z.object({ action: z.literal("room"), teacher, link: z.union([z.literal(""), zoomLink]) }),
  z.object({ action: z.literal("homework"), id, lines: z.array(z.string().trim().min(1).max(500)).min(1).max(30) }),
  z.object({ action: z.literal("complete"), id, lines: z.array(z.string().trim().min(1).max(500)).min(1).max(30), feedback: z.string().trim().max(4000).default(""), goal: z.string().trim().max(300).default(""), files: z.array(id).max(20).default([]) }),
  z.object({ action: z.literal("recording"), id, link: z.union([z.literal(""), zoomLink]), pass: z.string().trim().max(100).default("") }),
  z.object({ action: z.literal("file_start"), teacher, name: z.string().trim().min(1).max(160), type: z.string().max(60), size: z.number().int().positive() }),
  z.object({ action: z.literal("file_done"), id }),
  z.object({ action: z.literal("file_hide"), id }),
  z.object({ action: z.literal("email_again"), id }),
  z.object({ action: z.literal("credits"), userId: id, lessons: z.number().int().min(-50).max(50).refine((count) => count !== 0, "Please write a number."), note: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("message"), teacher, userId: id, body: z.string().trim().min(1).max(2000) }),
  z.object({ action: z.literal("teacher"), id: z.string().trim().min(1).max(80), name: z.string().trim().min(1).max(80), teaches: z.string().trim().max(80).default(""), email: z.union([z.literal(""), z.email().max(200)]), active: z.boolean(), auto: z.boolean().optional() }),
]);

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The owner sees every teacher. A teacher sees their own lessons, and nobody else sees any. */
async function open(request: Request) {
  const db = createSupabaseAdminClient();
  if (!db) return { ok: false as const, response: refuse("The database is not connected.", 503) };
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (token.split(".").length !== 3) {
    const guard = await requireAdminApi(request);
    return guard.ok ? { ok: true as const, db, scope: "all" as Scope } : guard;
  }
  const person = await panelPerson(token).catch((error) => (console.error("Panel sign-in:", error), null));
  if (!person) return { ok: false as const, response: refuse("Please sign in to the panel again.", 401) };
  if (person.role === "owner") return { ok: true as const, db, scope: "all" as Scope };
  const { data } = await db.from("live_teachers").select("id").eq("id", person.id).eq("active", true).eq("is_main", false).maybeSingle();
  if (!data) return { ok: false as const, response: refuse("You are not a teacher of private lessons yet. Shoorasena Das can add you.", 403) };
  return { ok: true as const, db, scope: { teacherId: person.id } as Scope };
}

export async function GET(request: Request) {
  const opened = await open(request);
  if (!opened.ok) return opened.response;
  try {
    return NextResponse.json(await teacherLessons(opened.db, opened.scope));
  } catch (error) {
    console.error(error);
    return refuse("The lessons could not be loaded.", 500);
  }
}

/** Every change answers with the fresh page. */
export async function POST(request: Request) {
  const opened = await open(request);
  if (!opened.ok) return opened.response;
  const { db, scope } = opened;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message || "Please check what you wrote.", 400);
  const input = parsed.data;
  const whose = scope === "all" ? (("teacher" in input && input.teacher) || "main") : scope.teacherId;
  try {
    if (input.action === "teacher") {
      if (scope !== "all") return refuse("Only the owner changes the teachers.", 403);
      await saveTeacher(db, { id: input.id, name: input.name, teaches: input.teaches, email: input.email, active: input.active, ...(input.auto === undefined ? {} : { auto_book: input.auto }) });
    } else if (input.action === "times") await setTimes(db, whose, input.add, input.remove);
    else if (input.action === "room") await setRoom(db, scope, whose, input.link);
    else if (input.action === "file_start") return NextResponse.json({ ...(await teacherLessons(db, scope)), upload: await startFile(db, whose, input) });
    else if (input.action === "file_done") await finishFile(db, scope, input.id);
    else if (input.action === "file_hide") await hideFile(db, scope, input.id);
    else if (input.action === "email_again") await sendAgain(db, scope, input.id);
    else if (input.action === "credits") {
      if (scope !== "all") return refuse("Only the owner gives lessons.", 403);
      await giveCredits(db, input.userId, input.lessons, input.note);
    } else if (input.action === "message") {
      if (scope !== "all" && !(await knowsStudent(db, whose, input.userId))) return refuse("This student has no lesson with you.", 403);
      await writeMessage(db, input.userId, whose, input.body, true);
    } else {
      await ownLesson(db, scope, input.id);
      if (input.action === "accept") await acceptLesson(db, scope, input.id, input.reply);
      else if (input.action === "offer") await offerTime(db, scope, input.id, input.startsAt, input.reply);
      else if (input.action === "decline") await declineLesson(db, scope, input.id, input.reply);
      else if (input.action === "zoom") await setZoomLink(db, scope, input.id, input.link);
      else if (input.action === "complete") await completeLesson(db, scope, input.id, input);
      else if (input.action === "recording") await setRecording(db, scope, input.id, input.link, input.pass);
      else await giveHomework(db, input.id, input.lines);
    }
    return NextResponse.json(await teacherLessons(db, scope));
  } catch (error) {
    if (error instanceof LessonError) return refuse(error.message, 409);
    console.error(error);
    return refuse("This did not work. Please try again.", 500);
  }
}
