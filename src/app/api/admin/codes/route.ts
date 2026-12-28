import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeCode } from "@/lib/academy/codes";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { COURSES } from "@/lib/coursePricing";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const codeSchema = z.object({
  code: z.string().transform(normalizeCode).pipe(z.string().min(3)),
  course_id: z.string().refine((id) => Object.hasOwn(COURSES, id)),
  percent_off: z.number().int().min(1).max(100),
  max_uses: z.number().int().min(1).max(100_000),
  last_day: z.iso.date().nullable(),
  is_active: z.boolean(),
  isNew: z.boolean().default(false),
});

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const { data, error } = await admin
    .from("course_codes")
    .select("code,course_id,percent_off,max_uses,last_day,is_active,uses:course_code_uses(email,created_at)")
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "course_code_uses", ascending: false });
  if (error) return NextResponse.json({ error: "The codes could not be loaded. Has the new SQL file been run?" }, { status: 503 });
  return NextResponse.json({ codes: data });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const parsed = codeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A code needs at least 3 letters or numbers, a discount from 1 to 100, and a number of people." }, { status: 400 });
  const { isNew, code, ...values } = parsed.data;
  const { error } = isNew ? await admin.from("course_codes").insert({ code, ...values }) : await admin.from("course_codes").update(values).eq("code", code);
  if (error) return NextResponse.json({ error: error.code === "23505" ? "This code exists already." : "The code could not be saved." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
