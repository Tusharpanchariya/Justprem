import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { STUDIO_CATALOG_TAG } from "@/lib/cacheTags";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { readKirtanText, writeKirtanText, type KirtanLyricRow } from "@/lib/student/chordSheetKirtan";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    id: z.string().max(100).nullable(),
    title: z.string().trim().min(1).max(160),
    original_key: z.string().trim().regex(/^[A-G](#|b)?m?$/),
    deity_category: z.string().trim().max(80),
    description: z.string().trim().max(2000),
    sort_order: z.number().int().min(1).max(999),
    is_published: z.boolean(),
    words: z.string().trim().min(1).max(20_000),
  }),
  z.object({ action: z.literal("delete"), id: z.string().max(100) }),
]);

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const { data, error } = await admin
    .from("kirtans")
    .select("id,title,original_key,deity_category,description,sort_order,is_published,kirtan_lyrics(line_order,stanza_label,segments)")
    .eq("course_id", LEVEL_2_ID)
    .order("sort_order");
  if (error) return NextResponse.json({ error: "The kirtans could not be loaded. Has the new SQL file been run?" }, { status: 503 });
  return NextResponse.json({ kirtans: data.map(({ kirtan_lyrics, ...kirtan }) => ({ ...kirtan, words: writeKirtanText(kirtan_lyrics as KirtanLyricRow[]) })) });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A kirtan needs a title, a key such as C or Am, and its words." }, { status: 400 });
  const input = parsed.data;

  if (input.action === "delete") {
    const { error } = await admin.from("kirtans").delete().eq("id", input.id).eq("course_id", LEVEL_2_ID);
    if (error) return NextResponse.json({ error: "The kirtan could not be deleted." }, { status: 500 });
    revalidateTag(STUDIO_CATALOG_TAG, { expire: 0 });
    return NextResponse.json({ notice: "The kirtan is deleted." });
  }

  const lines = readKirtanText(input.words);
  if (!lines.length) return NextResponse.json({ error: "Please add the words of the kirtan." }, { status: 400 });
  const values = {
    title: input.title, original_key: input.original_key, learning_key: input.original_key, scale_type: input.original_key.endsWith("m") ? "Minor" : "Major",
    deity_category: input.deity_category || "Universal", description: input.description, sort_order: input.sort_order, is_published: input.is_published,
  };
  let id = input.id;
  if (id) {
    const { data } = await admin.from("kirtans").update(values).eq("id", id).eq("course_id", LEVEL_2_ID).select("id").maybeSingle();
    if (!data) return NextResponse.json({ error: "This kirtan no longer exists." }, { status: 404 });
  } else {
    id = `level-2-${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await admin.from("kirtans").insert({ id, slug: id, course_id: LEVEL_2_ID, level: "Intermediate", ...values });
    if (error) return NextResponse.json({ error: "The kirtan could not be saved." }, { status: 500 });
  }

  // The new words go in first, so the kirtan is never empty.
  const { data: old } = await admin.from("kirtan_lyrics").select("id").eq("kirtan_id", id);
  const { error } = await admin.from("kirtan_lyrics").insert(lines.map((line) => ({ kirtan_id: id, ...line })));
  if (error) return NextResponse.json({ error: "The words could not be saved. The old ones are still there." }, { status: 500 });
  if (old?.length) await admin.from("kirtan_lyrics").delete().in("id", old.map((row) => row.id));
  revalidateTag(STUDIO_CATALOG_TAG, { expire: 0 });
  return NextResponse.json({ notice: input.is_published ? "Saved. Level 2 students see it now." : "Saved. Students do not see it yet." });
}
