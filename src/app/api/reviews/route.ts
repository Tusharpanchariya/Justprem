import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { checkRateLimit } from "@/lib/security/rateLimit";
export async function GET() {
  const db = createSupabaseAdminClient();
  const rows = await db
    ?.from("reviews")
    .select("id,name,rating,message,avatar_url,created_at,course_id,show_name,reply,featured_place,user_id")
    .eq("is_visible", true)
    .order("created_at", { ascending: false });
  if (!rows || rows.error) return Response.json({ error: "Reviews unavailable." }, { status: 503 });
  return Response.json({
    reviews: rows.data.map((r) => ({
      id: r.id,
      name: r.show_name ? r.name : "Anonymous student",
      avatarUrl: r.show_name ? r.avatar_url : null,
      rating: r.rating,
      message: r.message,
      createdAt: r.created_at,
      course: r.course_id === LEVEL_1_ID,
      verified: !!r.user_id && r.course_id === LEVEL_1_ID,
      reply: r.reply,
      place: r.featured_place,
    })),
  });
}
export async function POST(request: Request) {
  const db = createSupabaseAdminClient();
  const parsed = z
    .object({
      rating: z.number().int().min(1).max(5),
      message: z.string().trim().min(10).max(2000),
      email: z.email().max(254),
      name: z.string().trim().max(80),
      avatarUrl: z.string().max(500).optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success || !db) return Response.json({ error: "Unable to accept this review." }, { status: 400 });
  const { avatarUrl, name, ...rest } = parsed.data;
  if (!checkRateLimit("review:" + rest.email.toLowerCase(), 5, 3600000).allowed)
    return Response.json({ error: "Please try later." }, { status: 429 });
  if (
    avatarUrl &&
    !avatarUrl.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + "/storage/v1/object/public/review-avatars/")
  )
    return Response.json({ error: "Invalid picture." }, { status: 400 });
  const { error } = await db
    .from("reviews")
    .insert({ ...rest, name: name || "Anonymous customer", avatar_url: avatarUrl || null, is_visible: false });
  return error ? Response.json({ error: "Submission failed." }, { status: 500 }) : Response.json({ pending: true });
}
