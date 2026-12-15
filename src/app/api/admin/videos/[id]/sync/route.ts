import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { BunnyStreamApiError, deleteVideo } from "@/lib/video/bunnyStreamService";
import { syncCourseVideoFromBunny } from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

const syncSchema = z
  .object({
    uploadState: z.enum(["uploaded", "failed", "cancelled", "sync"]).default("sync"),
    errorMessage: z.string().trim().max(500).optional(),
  })
  .optional();

export async function POST(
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

  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    rawBody = {};
  }

  const parsed = syncSchema.safeParse(rawBody);
  const uploadState = parsed.success ? parsed.data?.uploadState ?? "sync" : "sync";
  const errMsg = parsed.success ? parsed.data?.errorMessage : undefined;

  if (uploadState === "cancelled") {
    await deleteVideo(row.bunny_video_id, row.bunny_library_id).catch(() => {});
    const { data: updated } = await admin
      .from("course_videos")
      .update({
        upload_status: "cancelled",
        processing_status: "failed",
        is_published: false,
        error_message: errMsg || "Upload cancelled by administrator.",
      })
      .eq("id", id)
      .select("*")
      .single();
    return NextResponse.json({ video: updated });
  }

  if (uploadState === "failed") {
    const { data: updated } = await admin
      .from("course_videos")
      .update({
        upload_status: "failed",
        processing_status: "failed",
        is_published: false,
        error_message: errMsg || "Video transfer failed before reaching Bunny Stream.",
      })
      .eq("id", id)
      .select("*")
      .single();
    return NextResponse.json({ video: updated });
  }

  if (uploadState === "uploaded") {
    await admin
      .from("course_videos")
      .update({
        upload_status: "uploaded",
        processing_status: row.processing_status === "ready" ? "ready" : "processing",
        error_message: null,
      })
      .eq("id", id);
  }

  try {
    const refreshed = await syncCourseVideoFromBunny(admin, row);
    return NextResponse.json({ video: refreshed ?? row });
  } catch (err) {
    if (err instanceof BunnyStreamApiError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to synchronize video status with Bunny Stream." }, { status: 500 });
  }
}
