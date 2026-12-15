import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { deleteVideo } from "@/lib/video/bunnyStreamService";
import {
  syncCourseVideoFromBunny,
  syncPrimaryLessonVideoPointer,
} from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

/**
 * Safe Video Replacement Commit:
 * 1) Verifies new replacement video is 'ready'
 * 2) Publishes the replacement video and clears replaces_video_id
 * 3) Deletes previous Bunny video asset + previous DB row ONLY after replacement is active
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Database unavailable." }, { status: 503 });

  const { data: replacement } = await admin.from("course_videos").select("*").eq("id", id).maybeSingle();
  if (!replacement) {
    return NextResponse.json({ error: "Replacement video record not found." }, { status: 404 });
  }

  const latest = (await syncCourseVideoFromBunny(admin, replacement)) || replacement;
  if (latest.processing_status !== "ready") {
    return NextResponse.json(
      {
        error: `Replacement video is still '${latest.processing_status}'. Wait until Bunny marks it 'ready' before replacing the active video.`,
      },
      { status: 409 },
    );
  }

  const previousId = replacement.replaces_video_id as string | null;
  let previousRow: Record<string, unknown> | null = null;
  if (previousId) {
    const { data: prev } = await admin.from("course_videos").select("*").eq("id", previousId).maybeSingle();
    previousRow = (prev as Record<string, unknown> | null) ?? null;
  }

  const { data: activated, error: activateErr } = await admin
    .from("course_videos")
    .update({
      is_published: true,
      replaces_video_id: null,
      display_order: previousRow?.display_order ?? replacement.display_order,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (activateErr || !activated) {
    return NextResponse.json({ error: "Could not activate replacement video." }, { status: 500 });
  }

  await syncPrimaryLessonVideoPointer(admin, replacement.lesson_id);

  if (previousRow) {
    await deleteVideo(
      String(previousRow.bunny_video_id),
      String(previousRow.bunny_library_id),
    ).catch(() => {});
    await admin.from("course_videos").delete().eq("id", String(previousRow.id));
  }

  return NextResponse.json({
    activated,
    replacedVideoDeleted: Boolean(previousRow),
  });
}
