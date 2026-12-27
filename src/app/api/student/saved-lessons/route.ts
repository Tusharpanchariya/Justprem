import { z } from "zod";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { getCachedCourseCatalog } from "@/lib/student/studentRepository";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const ITEM_TYPE = "lesson";
const saveSchema = z.object({ lessonIds: z.array(z.string().trim().min(1).max(20)).min(1).max(60), saved: z.boolean() });

/** The lessons this student marked to find again. */
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const admin = createSupabaseAdminClient();
  if (!admin || ctx.userId === LOCAL_TEST_USER_ID) return jsonWithDeviceCookie(ctx, { lessonIds: [] });
  const { data, error } = await admin
    .from("student_favorites")
    .select("item_id")
    .eq("user_id", ctx.userId)
    .eq("item_type", ITEM_TYPE);
  if (error) return Response.json({ error: "Your saved lessons could not be loaded." }, { status: 500 });
  return jsonWithDeviceCookie(ctx, { lessonIds: (data as Array<{ item_id: string }>).map((row) => row.item_id) });
}

export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Unknown lesson." }, { status: 400 });
  const { saved } = parsed.data;
  const { lessons } = await getCachedCourseCatalog(LEVEL_1_ID);
  const enrolled = ctx.isEnrolledInCourse(LEVEL_1_ID);
  const lessonIds = parsed.data.lessonIds.filter((id) => lessons.some((lesson) => lesson.id === id && (enrolled || lesson.is_preview)));
  if (!lessonIds.length) return Response.json({ error: "This lesson opens with the course." }, { status: 403 });

  const admin = createSupabaseAdminClient();
  if (!admin || ctx.userId === LOCAL_TEST_USER_ID) return jsonWithDeviceCookie(ctx, { success: true });
  const { error } = saved
    ? await admin
        .from("student_favorites")
        .upsert(
          lessonIds.map((id) => ({ user_id: ctx.userId, item_type: ITEM_TYPE, item_id: id })),
          { onConflict: "user_id,item_type,item_id", ignoreDuplicates: true },
        )
    : await admin.from("student_favorites").delete().eq("user_id", ctx.userId).eq("item_type", ITEM_TYPE).in("item_id", lessonIds);
  if (error) {
    // 23514: supabase_level_1_launch.sql, which allows saved lessons, has not been run yet.
    console.error("Saved lesson could not be stored:", error);
    return Response.json({ error: "The lesson could not be saved. Please try again." }, { status: 500 });
  }
  return jsonWithDeviceCookie(ctx, { success: true });
}
