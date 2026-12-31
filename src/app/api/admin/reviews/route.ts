import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { z } from "zod";
export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const result = await createSupabaseAdminClient()
    ?.from("reviews")
    .select("id,name,rating,message,course_id,is_visible,reply,featured_place,decided_at")
    .order("created_at", { ascending: false });
  return result && !result.error
    ? Response.json({ reviews: result.data })
    : Response.json({ error: "Reviews unavailable." }, { status: 503 });
}
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const parsed = z
    .object({
      id: z.uuid(),
      is_visible: z.boolean(),
      reply: z.string().trim().max(2000),
      featured_place: z.number().int().min(1).max(3).nullable(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid review." }, { status: 400 });
  const { id, is_visible, reply, featured_place } = parsed.data;
  const result = await createSupabaseAdminClient()
    ?.from("reviews")
    .update({
      is_visible,
      reply,
      featured_place: is_visible ? featured_place : null,
      decided_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (result && !result.error) revalidatePath("/sound-of-devotion/recorded-foundation");
  return result && !result.error
    ? Response.json({ ok: true })
    : Response.json({ error: "Could not save. Check that the featured position is free." }, { status: 409 });
}
