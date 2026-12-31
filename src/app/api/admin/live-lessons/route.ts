import { NextResponse } from "next/server";
import { z } from "zod";
import { acceptLesson, declineLesson, giveHomework, LessonError, offerTime, setRoom, setTimes, setZoomLink, teacherLessons, writeMessage } from "@/lib/academy/liveLessons";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const id = z.uuid();
const time = z.iso.datetime().transform((iso) => new Date(iso).toISOString());
const reply = z.string().trim().max(1000).default("");
const zoomLink = z.string().trim().max(500).regex(/^https:\/\/([a-z0-9-]+\.)*zoom\.us\//, "Please paste a link that starts with https:// and belongs to zoom.us.");
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("times"), add: z.array(time).max(200).default([]), remove: z.array(time).max(200).default([]) }),
  z.object({ action: z.literal("accept"), id, reply }),
  z.object({ action: z.literal("offer"), id, startsAt: time, reply }),
  z.object({ action: z.literal("decline"), id, reply }),
  z.object({ action: z.literal("zoom"), id, link: zoomLink }),
  z.object({ action: z.literal("room"), link: z.union([z.literal(""), zoomLink]) }),
  z.object({ action: z.literal("homework"), id, lines: z.array(z.string().trim().min(1).max(500)).min(1).max(30) }),
  z.object({ action: z.literal("message"), userId: id, body: z.string().trim().min(1).max(2000) }),
]);

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return refuse("The database is not connected.", 503);
  try {
    return NextResponse.json(await teacherLessons(db));
  } catch (error) {
    console.error(error);
    return refuse("The lessons could not be loaded.", 500);
  }
}

/** Every change answers with the fresh page. */
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return refuse("The database is not connected.", 503);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message || "Please check what you wrote.", 400);
  const input = parsed.data;
  try {
    if (input.action === "times") await setTimes(db, input.add, input.remove);
    else if (input.action === "accept") await acceptLesson(db, input.id, input.reply);
    else if (input.action === "offer") await offerTime(db, input.id, input.startsAt, input.reply);
    else if (input.action === "decline") await declineLesson(db, input.id, input.reply);
    else if (input.action === "zoom") await setZoomLink(db, input.id, input.link);
    else if (input.action === "room") await setRoom(db, input.link);
    else if (input.action === "homework") await giveHomework(db, input.id, input.lines);
    else await writeMessage(db, input.userId, input.body, true);
    return NextResponse.json(await teacherLessons(db));
  } catch (error) {
    if (error instanceof LessonError) return refuse(error.message, 409);
    console.error(error);
    return refuse("This did not work. Please try again.", 500);
  }
}
