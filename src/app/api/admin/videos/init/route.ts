import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import {
  BunnyStreamApiError,
  createVideo,
  deleteVideo,
  ensureCourseCollection,
  generateUploadAuthorization,
  getBunnyConfig,
} from "@/lib/video/bunnyStreamService";
import { isAllowedVideoFile } from "@/lib/video/courseVideoRepository";

export const runtime = "nodejs";

const initSchema = z.object({
  courseId: z.string().trim().min(2).max(100),
  moduleId: z.string().trim().min(2).max(100),
  lessonId: z.string().trim().min(1).max(100),
  videoTitle: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  originalFileName: z.string().trim().min(3).max(240),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(1).max(20 * 1024 * 1024 * 1024), // up to 20 GB
  displayOrder: z.number().int().min(1).max(999).default(1),
  replaceVideoId: z.string().uuid().optional(),
  autoPublishWhenReady: z.boolean().default(true),
});

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const cfg = getBunnyConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Bunny Stream credentials (BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY) are not configured on the server.",
        code: "BUNNY_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = initSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid video initialization parameters.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const fileCheck = isAllowedVideoFile(data.originalFileName, data.mimeType);
  if (!fileCheck.valid) {
    return NextResponse.json({ error: fileCheck.error }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database service unavailable." }, { status: 503 });
  }

  // Validate course -> module -> lesson relationship
  const [courseRes, modRes, lessonRes] = await Promise.all([
    admin.from("courses").select("id, title").eq("id", data.courseId).maybeSingle(),
    admin
      .from("course_modules")
      .select("id, module_number, title")
      .eq("id", data.moduleId)
      .eq("course_id", data.courseId)
      .maybeSingle(),
    admin
      .from("lessons")
      .select("id, lesson_number, title, module_id")
      .eq("id", data.lessonId)
      .eq("course_id", data.courseId)
      .maybeSingle(),
  ]);

  if (!courseRes.data || !modRes.data || !lessonRes.data || lessonRes.data.module_id !== data.moduleId) {
    return NextResponse.json(
      { error: "Selected course, module, or lesson hierarchy is invalid." },
      { status: 400 },
    );
  }

  // Duplicate upload prevention: block if an identical active/in-progress upload exists unless replacing
  if (data.replaceVideoId) {
    const { data: targetRow } = await admin
      .from("course_videos")
      .select("id, lesson_id")
      .eq("id", data.replaceVideoId)
      .maybeSingle();
    if (!targetRow || targetRow.lesson_id !== data.lessonId) {
      return NextResponse.json({ error: "Replacement target video not found for this lesson." }, { status: 404 });
    }
  } else {
    const { data: inFlight } = await admin
      .from("course_videos")
      .select("id, original_file_name, upload_status, created_at")
      .eq("lesson_id", data.lessonId)
      .eq("original_file_name", data.originalFileName)
      .in("upload_status", ["pending", "uploading"])
      .limit(1);

    if (inFlight && inFlight.length > 0) {
      return NextResponse.json(
        {
          error: `An upload for "${data.originalFileName}" is already in progress on this lesson. Resume or cancel it before starting another.`,
          code: "DUPLICATE_ACTIVE_UPLOAD",
          existingVideoRowId: inFlight[0].id,
        },
        { status: 409 },
      );
    }
  }

  const bunnyTitle = `${courseRes.data.title} · M${modRes.data.module_number} · ${lessonRes.data.lesson_number} — ${data.videoTitle}`;
  const collectionName = `${courseRes.data.id} / Module-${modRes.data.module_number.padStart(2, "0")}`;

  let createdBunnyGuid = "";
  try {
    const collectionId = await ensureCourseCollection(collectionName, cfg.libraryId);
    const createdBunny = await createVideo({
      title: bunnyTitle,
      collectionId,
      libraryId: cfg.libraryId,
    });
    createdBunnyGuid = createdBunny.guid;

    const uploadAuth = generateUploadAuthorization({
      videoId: createdBunny.guid,
      title: bunnyTitle,
      filetype: data.mimeType || "video/mp4",
      collectionId: createdBunny.collectionId,
      libraryId: createdBunny.libraryId,
      expiresInSeconds: 7200, // 2h window for multi-GB uploads
    });

    const { data: insertedRow, error: insertErr } = await admin
      .from("course_videos")
      .insert({
        course_id: data.courseId,
        module_id: data.moduleId,
        lesson_id: data.lessonId,
        bunny_library_id: createdBunny.libraryId,
        bunny_collection_id: createdBunny.collectionId,
        bunny_video_id: createdBunny.guid,
        video_title: data.videoTitle,
        original_file_name: data.originalFileName,
        description: data.description || null,
        video_size_bytes: data.fileSizeBytes,
        playback_url: `https://iframe.mediadelivery.net/embed/${encodeURIComponent(createdBunny.libraryId)}/${encodeURIComponent(createdBunny.guid)}`,
        processing_status: "uploading",
        upload_status: "uploading",
        encode_progress: 0,
        // Safe Replace stays draft until committed after ready; new upload honors autoPublishWhenReady once ready
        is_published: data.replaceVideoId ? false : Boolean(data.autoPublishWhenReady),
        display_order: data.displayOrder,
        replaces_video_id: data.replaceVideoId || null,
        uploaded_by: guard.adminIdentity.userId,
      })
      .select("*")
      .single();

    if (insertErr || !insertedRow) {
      await deleteVideo(createdBunny.guid, createdBunny.libraryId).catch(() => {});
      console.error("Insert course_videos error:", insertErr);
      return NextResponse.json(
        { error: "Failed to persist video metadata. Bunny draft video was cleaned up automatically." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        video: insertedRow,
        uploadAuth,
      },
      { status: 201 },
    );
  } catch (err) {
    if (createdBunnyGuid) {
      await deleteVideo(createdBunnyGuid, cfg.libraryId).catch(() => {});
    }
    if (err instanceof BunnyStreamApiError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("POST /api/admin/videos/init error:", err);
    return NextResponse.json({ error: "Unexpected error initializing Bunny video upload." }, { status: 500 });
  }
}
