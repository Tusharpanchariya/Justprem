import { COURSE_CATALOG_TAG } from "@/lib/cacheTags";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import {
  buildCourseMaterialStoragePath,
  COURSE_MATERIALS_BUCKET,
  getSignedDownloadTtlSeconds,
  mapResourceTypeToLegacyKind,
  VALID_RESOURCE_TYPES,
  validateUploadedPdfFile,
  type CourseResourceType,
} from "@/lib/storage/courseMaterials";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });

  const { data: row, error } = await admin
    .from("course_resources")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !row) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const ttl = getSignedDownloadTtlSeconds();
  const { data: signed, error: signError } = await admin.storage
    .from(String(row.storage_bucket || COURSE_MATERIALS_BUCKET))
    .createSignedUrl(String(row.storage_path), ttl);

  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: "PDF binary not found in storage bucket." },
      { status: 404 },
    );
  }

  return NextResponse.json({ url: signed.signedUrl, expiresInSeconds: ttl });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });

  const { data: existing, error: fetchErr } = await admin
    .from("course_resources")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const contentType = request.headers.get("content-type") || "";
  let newUploadedPath: string | null = null;

  try {
    if (contentType.includes("multipart/form-data")) {
      // Safe File Replacement workflow: upload new -> update DB -> delete old if unreferenced
      const formData = await request.formData();
      const file = formData.get("file");
      const resourceName = String(formData.get("resourceName") || existing.resource_name || existing.title).trim().slice(0, 180);
      const description =
        formData.has("description")
          ? String(formData.get("description") || "").trim().slice(0, 1000) || null
          : existing.description;
      const displayOrder = formData.has("displayOrder")
        ? Math.max(1, Math.min(999, Number(formData.get("displayOrder") || 1) || 1))
        : Number(existing.display_order || existing.sort_order || 1);
      const isPublished = formData.has("isPublished")
        ? String(formData.get("isPublished")) !== "false"
        : Boolean(existing.is_published);
      const rawType = String(formData.get("resourceType") || existing.resource_type || "module_pdf").trim();
      const resourceType = VALID_RESOURCE_TYPES.includes(rawType as CourseResourceType)
        ? (rawType as CourseResourceType)
        : "module_pdf";

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Select a replacement PDF file." }, { status: 400 });
      }

      const validated = await validateUploadedPdfFile(file);
      if (!validated.valid) {
        return NextResponse.json({ error: validated.error }, { status: 400 });
      }

      const [{ data: modRow }, lessonRes] = await Promise.all([
        admin.from("course_modules").select("module_number").eq("id", existing.module_id).maybeSingle(),
        existing.lesson_id
          ? admin.from("lessons").select("lesson_number").eq("id", existing.lesson_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const nextPath = buildCourseMaterialStoragePath({
        courseId: String(existing.course_id),
        moduleNumber: String(modRow?.module_number || "01"),
        lessonNumber: lessonRes.data ? String(lessonRes.data.lesson_number) : null,
        originalFileName: validated.originalFileName,
      });

      const { error: uploadErr } = await admin.storage
        .from(COURSE_MATERIALS_BUCKET)
        .upload(nextPath, validated.buffer, {
          contentType: "application/pdf",
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json({ error: `Replacement upload failed: ${uploadErr.message}` }, { status: 500 });
      }
      newUploadedPath = nextPath;

      const { data: updated, error: updateErr } = await admin
        .from("course_resources")
        .update({
          title: resourceName,
          resource_name: resourceName,
          description,
          display_order: displayOrder,
          sort_order: displayOrder,
          is_published: isPublished,
          resource_type: resourceType,
          resource_kind: mapResourceTypeToLegacyKind(resourceType),
          file_name: validated.originalFileName,
          original_file_name: validated.originalFileName,
          storage_bucket: COURSE_MATERIALS_BUCKET,
          storage_path: nextPath,
          file_size: validated.fileSize,
          file_size_bytes: validated.fileSize,
          mime_type: "application/pdf",
          uploaded_by: guard.adminIdentity.userId ?? existing.uploaded_by,
        })
        .eq("id", id)
        .select()
        .single();

      if (updateErr || !updated) {
        await admin.storage.from(COURSE_MATERIALS_BUCKET).remove([nextPath]);
        return NextResponse.json({ error: "Database update failed; previous file preserved." }, { status: 500 });
      }

      // Safely remove previous storage file only if no other resource row references it
      const oldBucket = String(existing.storage_bucket || COURSE_MATERIALS_BUCKET);
      const oldPath = String(existing.storage_path || "");
      if (oldPath && (oldBucket !== COURSE_MATERIALS_BUCKET || oldPath !== nextPath)) {
        const { count } = await admin
          .from("course_resources")
          .select("id", { count: "exact", head: true })
          .eq("storage_bucket", oldBucket)
          .eq("storage_path", oldPath);

        if ((count ?? 0) === 0) {
          await admin.storage.from(oldBucket).remove([oldPath]).catch(() => {});
        }
      }

      try {
        revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
      } catch {}

      return NextResponse.json({ success: true, resource: updated });
    }

    // Metadata-only JSON update
    const body = (await request.json()) as {
      resourceName?: string;
      description?: string | null;
      displayOrder?: number;
      isPublished?: boolean;
      resourceType?: string;
    };

    const updates: Record<string, unknown> = {};
    if (typeof body.resourceName === "string" && body.resourceName.trim().length >= 2) {
      const cleanName = body.resourceName.trim().slice(0, 180);
      updates.resource_name = cleanName;
      updates.title = cleanName;
    }
    if (body.description !== undefined) {
      updates.description = body.description ? String(body.description).trim().slice(0, 1000) : null;
    }
    if (typeof body.displayOrder === "number" && Number.isFinite(body.displayOrder)) {
      const ord = Math.max(1, Math.min(999, Math.floor(body.displayOrder)));
      updates.display_order = ord;
      updates.sort_order = ord;
    }
    if (typeof body.isPublished === "boolean") {
      updates.is_published = body.isPublished;
    }
    if (body.resourceType && VALID_RESOURCE_TYPES.includes(body.resourceType as CourseResourceType)) {
      updates.resource_type = body.resourceType;
      updates.resource_kind = mapResourceTypeToLegacyKind(body.resourceType as CourseResourceType);
    }

    const { data: updated, error: updateErr } = await admin
      .from("course_resources")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: "Unable to update resource metadata." }, { status: 500 });
    }

    try {
      revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
    } catch {}

    return NextResponse.json({ success: true, resource: updated });
  } catch (error) {
    if (newUploadedPath) {
      await admin.storage.from(COURSE_MATERIALS_BUCKET).remove([newUploadedPath]).catch(() => {});
    }
    console.error("PATCH /api/admin/resources/[id] error:", error);
    return NextResponse.json({ error: "Failed to update resource." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });

  const { data: existing, error: fetchErr } = await admin
    .from("course_resources")
    .select("id, storage_bucket, storage_path")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const { count } = await admin
    .from("course_resources")
    .select("id", { count: "exact", head: true })
    .eq("storage_bucket", existing.storage_bucket)
    .eq("storage_path", existing.storage_path);

  const { error: deleteRowErr } = await admin.from("course_resources").delete().eq("id", id);
  if (deleteRowErr) {
    return NextResponse.json({ error: "Failed to delete resource record." }, { status: 500 });
  }

  // Only remove storage file if this was the sole database reference
  if ((count ?? 1) <= 1 && existing.storage_path) {
    await admin.storage
      .from(String(existing.storage_bucket || COURSE_MATERIALS_BUCKET))
      .remove([String(existing.storage_path)])
      .catch((err) => console.error("Storage delete cleanup warning:", err));
  }

  try {
    revalidateTag(COURSE_CATALOG_TAG, { expire: 0 });
  } catch {}

  return NextResponse.json({ success: true, deletedId: id });
}
