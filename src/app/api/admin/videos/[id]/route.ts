import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { getPlaybackDetails } from "@/lib/student/bunnyStream";
import {
  BunnyStreamApiError,
  deleteVideo,
  updateVideoMetadata,
} from "@/lib/video/bunnyStreamService";
import { syncPrimaryLessonVideoPointer } from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

const patchSchema = z.object({
  videoTitle: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  displayOrder: z.number().int().min(1).max(999).optional(),
  isPublished: z.boolean().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const { data: row } = await admin.from("course_videos").select("*").eq("id", id).maybeSingle();
  if (!row) {
    return NextResponse.json({ error: "Video record not found." }, { status: 404 });
  }

  const playback = getPlaybackDetails({
    bunnyLibraryId: row.bunny_library_id,
    bunnyVideoId: row.bunny_video_id,
    thumbnailUrl: row.thumbnail_url,
  });

  return NextResponse.json({ video: row, playback });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const { data: existing } = await admin.from("course_videos").select("*").eq("id", id).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Video record not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid video update payload." }, { status: 400 });
  }

  const patchData = parsed.data;
  if (patchData.isPublished === true && existing.processing_status !== "ready") {
    return NextResponse.json(
      { error: "Only videos whose processing status is 'ready' can be published to students." },
      { status: 409 },
    );
  }

  if (patchData.videoTitle && patchData.videoTitle !== existing.video_title) {
    try {
      await updateVideoMetadata(
        existing.bunny_video_id,
        { title: patchData.videoTitle },
        existing.bunny_library_id,
      );
    } catch (err) {
      if (err instanceof BunnyStreamApiError && err.status !== 404) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
    }
  }

  const updateFields: Record<string, unknown> = {};
  if (patchData.videoTitle !== undefined) updateFields.video_title = patchData.videoTitle;
  if (patchData.description !== undefined) updateFields.description = patchData.description;
  if (patchData.displayOrder !== undefined) updateFields.display_order = patchData.displayOrder;
  if (patchData.isPublished !== undefined) updateFields.is_published = patchData.isPublished;

  const { data: updated, error } = await admin
    .from("course_videos")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Failed to update course video." }, { status: 500 });
  }

  await syncPrimaryLessonVideoPointer(admin, existing.lesson_id);

  return NextResponse.json({ video: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const { data: existing } = await admin.from("course_videos").select("*").eq("id", id).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Video record not found." }, { status: 404 });
  }

  try {
    await deleteVideo(existing.bunny_video_id, existing.bunny_library_id);
  } catch (err) {
    if (err instanceof BunnyStreamApiError && err.status >= 400 && err.status !== 404) {
      return NextResponse.json(
        { error: `Could not delete Bunny video asset: ${err.message}` },
        { status: err.status },
      );
    }
  }

  const { error: delErr } = await admin.from("course_videos").delete().eq("id", id);
  if (delErr) {
    return NextResponse.json({ error: "Bunny asset removed, but failed to delete DB row." }, { status: 500 });
  }

  await syncPrimaryLessonVideoPointer(admin, existing.lesson_id);

  return NextResponse.json({ deleted: true, id });
}
