import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { getBunnyConfig } from "@/lib/video/bunnyStreamService";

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
  const statusFilter = url.searchParams.get("status")?.trim() || "";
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
      .select("id, course_id, module_id, lesson_number, title, sort_order, is_preview, bunny_video_id")
      .eq("course_id", courseId)
      .order("sort_order"),
  ]);

  let vidQuery = admin
    .from("course_videos")
    .select("*", { count: "exact" })
    .eq("course_id", courseId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (moduleId) vidQuery = vidQuery.eq("module_id", moduleId);
  if (lessonId) vidQuery = vidQuery.eq("lesson_id", lessonId);
  if (statusFilter) vidQuery = vidQuery.eq("processing_status", statusFilter);
  if (search) {
    vidQuery = vidQuery.or(
      `video_title.ilike.%${search}%,original_file_name.ilike.%${search}%,bunny_video_id.ilike.%${search}%`,
    );
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: videos, error: vidErr, count } = await vidQuery.range(from, to);

  if (vidErr) {
    console.error("GET /api/admin/videos error:", vidErr);
    return NextResponse.json(
      {
        error: "Could not load course_videos. Ensure supabase_course_videos.sql has been executed.",
      },
      { status: 500 },
    );
  }

  const bunnyCfg = getBunnyConfig();

  return NextResponse.json({
    bunnyStatus: {
      configured: bunnyCfg.configured,
      hasLibraryId: Boolean(bunnyCfg.libraryId),
      hasApiKey: Boolean(bunnyCfg.apiKey),
      hasTokenKey: Boolean(bunnyCfg.tokenKey),
      hasCdnHostname: Boolean(bunnyCfg.cdnHostname),
      hasWebhookSecret: Boolean(bunnyCfg.webhookSecret),
      libraryId: bunnyCfg.libraryId || null,
    },
    courses: coursesRes.data ?? [],
    modules: modulesRes.data ?? [],
    lessons: lessonsRes.data ?? [],
    videos: videos ?? [],
    pagination: {
      page,
      pageSize,
      total: count ?? 0,
      totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
    },
  });
}
