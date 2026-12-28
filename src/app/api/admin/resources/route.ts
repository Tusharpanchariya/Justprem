import { COURSE_CATALOG_TAG } from "@/lib/cacheTags";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import {
  buildCourseMaterialStoragePath,
  COURSE_MATERIALS_BUCKET,
  getMaxCoursePdfBytes,
  getMaxCoursePdfSizeMb,
  mapResourceTypeToLegacyKind,
  VALID_RESOURCE_TYPES,
  validateUploadedPdfFile,
  type CourseResourceType,
} from "@/lib/storage/courseMaterials";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin client not configured." }, { status: 503 });
  }

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId")?.trim() || "recorded-bhakti-foundation";
  const moduleId = url.searchParams.get("moduleId")?.trim() || "";
  const lessonId = url.searchParams.get("lessonId")?.trim() || "";
  const search = url.searchParams.get("search")?.trim().toLowerCase() || "";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(5, Number(url.searchParams.get("pageSize") || 30)));

  const [coursesRes, modulesRes, lessonsRes] = await Promise.all([
    admin.from("courses").select("id, title, slug").order("created_at"),
    admin
      .from("course_modules")
      .select("id, course_id, module_number, title, sort_order")
      .eq("course_id", courseId)
      .order("sort_order"),
    admin
      .from("lessons")
      .select("id, course_id, module_id, lesson_number, title, sort_order")
      .eq("course_id", courseId)
      .order("sort_order"),
  ]);

  let resQuery = admin
    .from("course_resources")
    .select("*", { count: "exact" })
    .eq("course_id", courseId)
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (moduleId) resQuery = resQuery.eq("module_id", moduleId);
  if (lessonId === "__module_only__") resQuery = resQuery.is("lesson_id", null);
  else if (lessonId) resQuery = resQuery.eq("lesson_id", lessonId);

  if (search) {
    resQuery = resQuery.or(
      `resource_name.ilike.%${search}%,title.ilike.%${search}%,original_file_name.ilike.%${search}%`,
    );
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: resources, error: resError, count } = await resQuery.range(from, to);

  if (resError) {
    console.error("GET /api/admin/resources error:", resError);
    return NextResponse.json(
      {
        error:
          "Could not load course resources. Ensure supabase_course_materials_storage.sql has been executed.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    config: {
      bucket: COURSE_MATERIALS_BUCKET,
      maxSizeBytes: getMaxCoursePdfBytes(),
      maxSizeMb: getMaxCoursePdfSizeMb(),
      allowedMimeTypes: ["application/pdf"],
    },
    courses: coursesRes.data ?? [],
    modules: modulesRes.data ?? [],
    lessons: lessonsRes.data ?? [],
    resources: resources ?? [],
    pagination: {
      page,
      pageSize,
      total: count ?? 0,
    },
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin client not configured." }, { status: 503 });
  }

  let uploadedStoragePath: string | null = null;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const courseId = String(formData.get("courseId") || "").trim();
    const moduleId = String(formData.get("moduleId") || "").trim();
    const rawLessonId = String(formData.get("lessonId") || "").trim();
    const lessonId = rawLessonId || null;
    const resourceName = String(formData.get("resourceName") || "").trim().slice(0, 180);
    const description = String(formData.get("description") || "").trim().slice(0, 1000) || null;
    const rawResourceType = String(formData.get("resourceType") || (lessonId ? "lesson_pdf" : "module_pdf")).trim();
    const displayOrder = Math.max(1, Math.min(999, Number(formData.get("displayOrder") || 1) || 1));
    const isPublished = String(formData.get("isPublished") ?? "true") !== "false";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Select a PDF file to upload." }, { status: 400 });
    }
    if (!courseId || !moduleId) {
      return NextResponse.json({ error: "Course and Module selection are required." }, { status: 400 });
    }
    if (!resourceName || resourceName.length < 2) {
      return NextResponse.json({ error: "Enter a resource title (at least 2 characters)." }, { status: 400 });
    }
    if (!VALID_RESOURCE_TYPES.includes(rawResourceType as CourseResourceType)) {
      return NextResponse.json({ error: "Invalid resource type." }, { status: 400 });
    }
    const resourceType = rawResourceType as CourseResourceType;

    // 1. Validate PDF file signature, extension, MIME and size
    const validated = await validateUploadedPdfFile(file);
    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    // 2. Validate module & optional lesson belong to course
    const { data: modRow, error: modErr } = await admin
      .from("course_modules")
      .select("id, module_number")
      .eq("id", moduleId)
      .eq("course_id", courseId)
      .maybeSingle();

    if (modErr || !modRow) {
      return NextResponse.json({ error: "Selected module does not belong to this course." }, { status: 400 });
    }

    let lessonNumber: string | null = null;
    if (lessonId) {
      const { data: lessonRow, error: lessonErr } = await admin
        .from("lessons")
        .select("id, lesson_number")
        .eq("id", lessonId)
        .eq("module_id", moduleId)
        .eq("course_id", courseId)
        .maybeSingle();

      if (lessonErr || !lessonRow) {
        return NextResponse.json(
          { error: "Selected lesson does not belong to this module and course." },
          { status: 400 },
        );
      }
      lessonNumber = String(lessonRow.lesson_number);
    }

    // 3. Build organized path inside private bucket course-materials
    const storagePath = buildCourseMaterialStoragePath({
      courseId,
      moduleNumber: String(modRow.module_number),
      lessonNumber,
      originalFileName: validated.originalFileName,
    });

    // 4. Ensure private bucket exists, then upload PDF with upsert: false
    const { error: uploadError } = await admin.storage
      .from(COURSE_MATERIALS_BUCKET)
      .upload(storagePath, validated.buffer, {
        contentType: "application/pdf",
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 },
      );
    }
    uploadedStoragePath = storagePath;

    // 5. Save metadata record in PostgreSQL
    const insertPayload = {
      course_id: courseId,
      module_id: moduleId,
      lesson_id: lessonId,
      title: resourceName,
      resource_name: resourceName,
      file_name: validated.originalFileName,
      original_file_name: validated.originalFileName,
      storage_bucket: COURSE_MATERIALS_BUCKET,
      storage_path: storagePath,
      mime_type: "application/pdf",
      file_size_bytes: validated.fileSize,
      file_size: validated.fileSize,
      resource_kind: mapResourceTypeToLegacyKind(resourceType),
      resource_type: resourceType,
      description,
      sort_order: displayOrder,
      display_order: displayOrder,
      is_published: isPublished,
      uploaded_by: guard.adminIdentity.userId,
    };

    const { data: created, error: dbError } = await admin
      .from("course_resources")
      .insert(insertPayload)
      .select()
      .single();

    if (dbError || !created) {
      // Atomic cleanup: remove storage file so no orphaned PDF stays in bucket
      await admin.storage.from(COURSE_MATERIALS_BUCKET).remove([storagePath]);
      console.error("DB metadata insert failed; cleaned up storage object:", dbError);
      return NextResponse.json(
        {
          error:
            "Failed to save PDF metadata in database (storage upload rolled back cleanly). Ensure supabase_course_materials_storage.sql has been run.",
        },
        { status: 500 },
      );
    }

    try {
      revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
    } catch {}

    return NextResponse.json({ success: true, resource: created }, { status: 201 });
  } catch (error) {
    if (uploadedStoragePath) {
      await admin.storage.from(COURSE_MATERIALS_BUCKET).remove([uploadedStoragePath]).catch(() => {});
    }
    console.error("POST /api/admin/resources unexpected error:", error);
    return NextResponse.json({ error: "Unexpected error uploading PDF material." }, { status: 500 });
  }
}
