import { NextResponse } from "next/server";
import { z } from "zod";
import { visitorInIndia } from "@/lib/academy/courseCheckout";
import { answerOffer, askForLesson, callOff, LessonError, mayAskForLessons, moveLesson, studentLessons, takeBack, tickHomework, writeMessage } from "@/lib/academy/liveLessons";
import { hasIncludedLessons } from "@/lib/coursePricing";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const id = z.uuid();
const teacher = z.string().min(1).max(80);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ask"), teacherId: teacher, startsAt: z.iso.datetime(), note: z.string().trim().max(1000).default(""), zone: z.string().max(60), record: z.boolean().default(false) }),
  z.object({ action: z.literal("move"), id, startsAt: z.iso.datetime() }),
  z.object({ action: z.literal("call_off"), id }),
  z.object({ action: z.literal("answer"), id, yes: z.boolean() }),
  z.object({ action: z.literal("take_back"), id }),
  z.object({ action: z.literal("homework"), id, done: z.array(z.number().int().min(0).max(30)).max(31) }),
  z.object({ action: z.literal("message"), teacherId: teacher, body: z.string().trim().min(1).max(2000) }),
]);

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

async function open(request: Request) {
  if (!LIVE_LESSONS_ENABLED) return { ok: false as const, response: refuse("Not found.", 404) };
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth;
  const db = createSupabaseAdminClient();
  if (!db) return { ok: false as const, response: refuse("The lessons are not connected at the moment. Please try again later.", 503) };
  return { ok: true as const, ctx: auth.ctx, db };
}
type Opened = Extract<Awaited<ReturnType<typeof open>>, { ok: true }>;

async function answer(request: Request, { ctx, db }: Opened) {
  const courses = ctx.enrolledCourseIds;
  return jsonWithDeviceCookie(ctx, {
    name: ctx.profile.fullName,
    avatarUrl: ctx.profile.avatarUrl,
    mayAsk: mayAskForLessons(courses),
    included: hasIncludedLessons(courses),
    inIndia: visitorInIndia(request),
    ...(await studentLessons(db, ctx.userId, courses)),
  });
}

export async function GET(request: Request) {
  const opened = await open(request);
  if (!opened.ok) return opened.response;
  try {
    return await answer(request, opened);
  } catch (error) {
    console.error(error);
    return refuse("Your lessons could not be loaded. Please reload the page.", 500);
  }
}

/** Every change answers with the fresh page, so the student always sees what is true now. */
export async function POST(request: Request) {
  const opened = await open(request);
  if (!opened.ok) return opened.response;
  const { ctx, db } = opened;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse("Please check what you wrote and try again.", 400);
  const input = parsed.data;
  // Ticking homework sends no email, so it has no narrow limit.
  if (!checkRateLimit(`live-lessons:${input.action === "homework"}:${ctx.userId}`, input.action === "homework" ? 200 : 20, 3_600_000).allowed) return refuse("That was a lot at once. Please try again in an hour.", 429);
  try {
    if (input.action === "ask") await askForLesson(db, ctx.userId, ctx.enrolledCourseIds, input);
    else if (input.action === "answer") await answerOffer(db, ctx.userId, input.id, input.yes);
    else if (input.action === "move") await moveLesson(db, ctx.userId, input.id, input.startsAt);
    else if (input.action === "call_off") await callOff(db, ctx.userId, input.id);
    else if (input.action === "take_back") await takeBack(db, ctx.userId, input.id);
    else if (input.action === "homework") await tickHomework(db, ctx.userId, input.id, input.done);
    else {
      if (!mayAskForLessons(ctx.enrolledCourseIds)) return refuse("Messages to the teacher are for students of Level 1 and Level 2.", 403);
      await writeMessage(db, ctx.userId, input.teacherId, input.body, false);
    }
    return await answer(request, opened);
  } catch (error) {
    if (error instanceof LessonError) return refuse(error.message, 409);
    console.error(error);
    return refuse("This did not work. Please try again.", 500);
  }
}
