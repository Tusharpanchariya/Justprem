import { NextResponse } from "next/server";
import { zoomSays } from "@/lib/academy/liveLessons";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { signedByZoom, zoomChallenge } from "@/lib/zoom";

export const runtime = "nodejs";
export const maxDuration = 60;

type ZoomEvent = {
  event?: string;
  payload?: { plainToken?: string; object?: { id?: string | number; duration?: number; share_url?: string; password?: string; recording_play_passcode?: string } };
};

/** Messages from Zoom: a lesson has ended, or its recording is ready. Only the link is saved, never the video. */
export async function POST(request: Request) {
  const secret = process.env.ZOOM_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "ZOOM_WEBHOOK_SECRET is not set." }, { status: 503 });
  const raw = await request.text();
  if (!signedByZoom(raw, request.headers, secret)) return NextResponse.json({ error: "Unknown sender." }, { status: 401 });
  try {
    const { event = "", payload } = JSON.parse(raw) as ZoomEvent;
    if (event === "endpoint.url_validation" && payload?.plainToken) return NextResponse.json(zoomChallenge(payload.plainToken, secret));
    const meeting = payload?.object;
    if (!meeting?.id || !["meeting.ended", "recording.completed"].includes(event)) return NextResponse.json({ ok: true });
    const db = createSupabaseAdminClient();
    if (!db) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
    await zoomSays(db, { event, id: String(meeting.id), duration: meeting.duration, share_url: meeting.share_url, pass: meeting.password || meeting.recording_play_passcode });
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Zoom sends the message again after an error.
    console.error("Zoom message:", error);
    return NextResponse.json({ error: "Not saved yet." }, { status: 500 });
  }
}
