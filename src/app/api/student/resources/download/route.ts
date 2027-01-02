import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getStudentStudioData } from "@/lib/student/studentRepository";
import { lessonsOpenFor } from "@/lib/student/level2Lessons";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { COURSE_MATERIALS_BUCKET, getSignedDownloadTtlSeconds } from "@/lib/storage/courseMaterials";

const downloadSchema = z.object({
  scope: z.enum(["lesson", "module", "kirtan"]).optional(),
  resourceId: z.string().trim().min(1).max(160),
  courseId: z.string().trim().min(2).max(100).default("recorded-bhakti-foundation"),
  moduleId: z.string().trim().min(1).max(100).optional(),
  lessonId: z.string().trim().min(1).max(100).optional(),
  disposition: z.enum(["download", "preview"]).default("download"),
});

export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = downloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid resource download request." }, { status: 400 });
  }

  const { scope = "module", resourceId, courseId, moduleId, lessonId, disposition } = parsed.data;
  if (!lessonsOpenFor(ctx, courseId)) {
    return NextResponse.json(
      { error: "Course enrollment is required to access this PDF material.", code: "ENROLLMENT_REQUIRED" },
      { status: 403 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Storage service is not configured on the server." },
      { status: 503 },
    );
  }

  let bucket = COURSE_MATERIALS_BUCKET;
  let storagePath = "";
  let fileName = "resource.pdf";
  let resourceName = "Course Material";
  let fileSizeBytes = 0;
  let logScope: "lesson" | "module" | "kirtan" = scope;

  if (scope === "kirtan") {
    const studio = await getStudentStudioData(ctx.userId);
    const kirtan = studio.kirtans.find((k) => k.id === resourceId);
    if (!kirtan?.pdf_storage_path) {
      return NextResponse.json({ error: "Kirtan PDF resource not found." }, { status: 404 });
    }
    bucket = "course-resources";
    storagePath = kirtan.pdf_storage_path;
    fileName = kirtan.pdf_file_name || `${kirtan.slug}.pdf`;
    resourceName = kirtan.title;
  } else {
    // Query unified course_resources directly so published status / replacements take effect immediately.
    const { data: unifiedRow } = await admin
      .from("course_resources")
      .select("*")
      .eq("id", resourceId)
      .eq("course_id", courseId)
      .eq("is_published", true)
      .maybeSingle();

    let match: Record<string, unknown> | null = (unifiedRow as Record<string, unknown> | null) ?? null;

    if (!match) {
      const { data: legacyLessonRow } = await admin
        .from("lesson_resources")
        .select("*")
        .eq("id", resourceId)
        .eq("course_id", courseId)
        .eq("is_published", true)
        .maybeSingle();
      if (legacyLessonRow) {
        match = legacyLessonRow as Record<string, unknown>;
      }
    }

    if (!match) {
      return NextResponse.json({ error: "Requested PDF resource could not be found or is unpublished." }, { status: 404 });
    }

    const rowModuleId = match.module_id ? String(match.module_id) : null;
    const rowLessonId = match.lesson_id ? String(match.lesson_id) : null;

    if (lessonId && rowLessonId && rowLessonId !== lessonId) {
      return NextResponse.json({ error: "Resource does not belong to the specified lesson." }, { status: 403 });
    }
    if (moduleId && rowModuleId && rowModuleId !== moduleId) {
      return NextResponse.json({ error: "Resource does not belong to the specified module." }, { status: 403 });
    }

    bucket = String(match.storage_bucket || COURSE_MATERIALS_BUCKET);
    storagePath = String(match.storage_path || "");
    fileName = String(match.original_file_name || match.file_name || "document.pdf");
    resourceName = String(match.resource_name || match.title || fileName);
    fileSizeBytes = Number(match.file_size ?? match.file_size_bytes ?? 0);
    logScope = rowLessonId ? "lesson" : "module";
  }

  if (!storagePath) {
    return NextResponse.json({ error: "Storage object path is missing." }, { status: 404 });
  }

  const ttlSeconds = getSignedDownloadTtlSeconds();
  const { data: signed, error: signError } = await admin.storage
    .from(bucket)
    .createSignedUrl(
      storagePath,
      ttlSeconds,
      disposition === "download" ? { download: fileName } : undefined,
    );

  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      {
        error: `This PDF (${fileName}) is unavailable in private storage.`,
        code: "PDF_NOT_UPLOADED",
        fileName,
      },
      { status: 404 },
    );
  }

  if (ctx.userId !== LOCAL_TEST_USER_ID) {
    await admin.from("resource_download_logs").insert({
      user_id: ctx.userId,
      resource_scope: logScope,
      resource_id: resourceId,
    });
  }

  return jsonWithDeviceCookie(ctx, {
    url: signed.signedUrl,
    fileName,
    resourceName,
    fileSizeBytes,
    mimeType: "application/pdf",
    disposition,
    expiresInSeconds: ttlSeconds,
  });
}
