import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getVideoDetails,
  mapBunnyStatusToInternal,
  verifyBunnyWebhookSignature,
} from "@/lib/video/bunnyStreamService";
import { syncPrimaryLessonVideoPointer } from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

const bunnyWebhookSchema = z.object({
  VideoLibraryId: z.coerce.number(),
  VideoGuid: z.string().trim().min(6).max(120),
  Status: z.coerce.number().int(),
  EventId: z.string().trim().max(120).optional(),
  Timestamp: z.string().trim().max(80).optional(),
});

/**
 * Official Bunny Stream Webhook Handler:
 * - Verifies HMAC-SHA256 `X-BunnyStream-Signature` against raw request bytes using BUNNY_STREAM_WEBHOOK_SECRET.
 * - Enforces idempotency via `bunny_webhook_events` (EventId) + monotonic status checks.
 * - Fetches full authoritative video metadata (duration, size, thumbnail) on state changes.
 */
export async function POST(request: Request) {
  const rawBuffer = Buffer.from(await request.arrayBuffer());
  const signatureHeader = request.headers.get("x-bunnystream-signature");
  const signatureVersion = request.headers.get("x-bunnystream-signature-version");

  const verification = verifyBunnyWebhookSignature(rawBuffer, signatureHeader, signatureVersion);
  if (!verification.valid) {
    return NextResponse.json(
      { error: verification.reason || "Unauthorized Bunny webhook signature." },
      { status: 401 },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBuffer.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid JSON webhook payload." }, { status: 400 });
  }

  const parsed = bunnyWebhookSchema.safeParse(parsedBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Malformed Bunny webhook schema." }, { status: 400 });
  }

  const { VideoLibraryId, VideoGuid, Status, EventId, Timestamp } = parsed.data;
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  const eventKey = EventId || `${VideoGuid}:${Status}:${Timestamp || ""}`;

  // Idempotent delivery guard
  const { data: existingEvent } = await admin
    .from("bunny_webhook_events")
    .select("event_id")
    .eq("event_id", eventKey)
    .maybeSingle();

  if (existingEvent) {
    return NextResponse.json({ ok: true, deduplicated: true });
  }

  await admin
    .from("bunny_webhook_events")
    .upsert(
      {
        event_id: eventKey,
        video_guid: VideoGuid,
        video_library_id: String(VideoLibraryId),
        status: Status,
        raw_timestamp: Timestamp || null,
      },
      { onConflict: "event_id", ignoreDuplicates: true },
    );

  const { data: videoRow } = await admin
    .from("course_videos")
    .select("*")
    .eq("bunny_video_id", VideoGuid)
    .maybeSingle();

  if (!videoRow) {
    // Acknowledge cleanly so Bunny doesn't endlessly retry webhooks for videos managed outside DB
    return NextResponse.json({ ok: true, ignored: "VIDEO_NOT_REGISTERED" });
  }

  // Prevent out-of-order stale webhook regression once already ready
  if (videoRow.processing_status === "ready" && Status < 3) {
    return NextResponse.json({ ok: true, ignored: "STALE_LOWER_STATUS" });
  }

  const mappedStatus = mapBunnyStatusToInternal(Status);
  const updatePatch: Record<string, unknown> = {
    processing_status: mappedStatus,
    upload_status: mappedStatus === "failed" ? videoRow.upload_status : "completed",
    last_webhook_event_id: eventKey,
    last_webhook_status: Status,
    error_message: mappedStatus === "failed" ? "Bunny Stream reported encoding failure." : null,
  };

  try {
    const details = await getVideoDetails(VideoGuid, String(VideoLibraryId));
    updatePatch.processing_status = details.processingStatus;
    updatePatch.encode_progress = details.encodeProgress;
    if (details.length > 0) updatePatch.video_duration_seconds = details.length;
    if (details.storageSize > 0) updatePatch.video_size_bytes = details.storageSize;
    if (details.thumbnailUrl) updatePatch.thumbnail_url = details.thumbnailUrl;
    updatePatch.playback_url = details.playbackUrl;
  } catch {
    // Non-fatal: webhook status update still persists even if detail fetch transiently fails
    if (mappedStatus === "ready") updatePatch.encode_progress = 100;
  }

  await admin.from("course_videos").update(updatePatch).eq("id", videoRow.id);

  if (updatePatch.processing_status === "ready" && videoRow.is_published) {
    await syncPrimaryLessonVideoPointer(admin, videoRow.lesson_id);
  }

  return NextResponse.json({
    ok: true,
    videoId: videoRow.id,
    processingStatus: updatePatch.processing_status,
  });
}
