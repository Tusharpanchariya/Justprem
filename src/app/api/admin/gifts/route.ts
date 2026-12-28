import { requireAdminApi } from "@/lib/auth/adminGuard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { studentPeople } from "@/lib/student/studentPeople";
import { getCourseSettings } from "@/lib/academySettings";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { z } from "zod";
export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  if (!db) return Response.json({ error: "Unavailable" }, { status: 503 });
  const [balances, uses] = await Promise.all([
    db.from("student_gift_balances").select("*").order("created_at", { ascending: false }),
    db.from("student_gift_uses").select("gift_id,order_id,loves,status"),
  ]);
  if (balances.error || uses.error) return Response.json({ error: "Cannot load gifts." }, { status: 503 });
  const people = await studentPeople(
    db,
    balances.data.map((g) => g.user_id),
  );
  return Response.json({
    gifts: balances.data.map((g) => ({
      ...g,
      email: people.get(g.user_id)?.email,
      uses: uses.data.filter((u) => u.gift_id === g.id),
    })),
  });
}
export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const db = createSupabaseAdminClient();
  const parsed = z
    .object({
      email: z.email(),
      reason: z.string().trim().min(1).max(240),
      loves: z.number().int().positive().max(100000),
    })
    .safeParse(await request.json().catch(() => null));
  if (!db || !parsed.success) return Response.json({ error: "Check the gift details." }, { status: 400 });
  const { email, ...values } = parsed.data;
  const { data } = await db.from("profiles").select("id").eq("email", email.toLowerCase()).single();
  if (!data) return Response.json({ error: "Student not found." }, { status: 404 });
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() + (await getCourseSettings(LEVEL_1_ID)).giftMonths);
  const { error } = await db
    .from("student_gifts")
    .insert({ ...values, user_id: data.id, course_id: LEVEL_1_ID, source: "team", expires_at: date.toISOString() });
  return error ? Response.json({ error: "Gift not saved." }, { status: 500 }) : Response.json({ ok: true });
}
