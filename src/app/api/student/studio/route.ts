import { LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getStudentStudioData } from "@/lib/student/studentRepository";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const studioActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_favorite"),
    itemType: z.enum(["kirtan", "chord", "scale", "progression", "exercise"]),
    itemId: z.string().trim().min(1).max(120),
  }),
  z.object({
    action: z.literal("save_chord_positions"),
    kirtanId: z.string().trim().min(1).max(120),
    positions: z.record(z.string().regex(/^\d{1,3}:\d{1,2}$/), z.number().min(-40).max(40)).refine((value) => Object.keys(value).length <= 200),
  }),
  z.object({
    action: z.literal("log_practice"),
    studioSection: z.enum([
      "kirtans",
      "scales",
      "chords",
      "family_chords",
      "progressions",
      "transpose",
      "sound_room",
      "practice_quiz",
    ]),
    itemType: z.string().trim().min(1).max(60),
    itemId: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(160),
    musicalKey: z.string().trim().max(40).optional(),
    durationSeconds: z.number().int().min(0).max(14_400).default(60),
    score: z.number().int().min(0).max(100).optional(),
  }),
]);

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const enrolled = ctx.isEnrolledInCourse(LEVEL_1_ID);
  const studio = await getStudentStudioData(ctx.userId);

  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile: {
      fullName: ctx.profile.fullName,
      avatarUrl: ctx.profile.avatarUrl,
    },
    enrolled,
    hasLevel2: ctx.isEnrolledInCourse(LEVEL_2_ID),
    kirtans: studio.kirtans.filter((k) => k.is_public_preview || ctx.isEnrolledInCourse(k.course_id)),
    scales: enrolled ? studio.scales : studio.scales.filter((s) => s.is_public_preview),
    ragas: enrolled ? studio.ragas : studio.ragas.filter((r) => r.is_public_preview),
    chords: enrolled ? studio.chords : [],
    progressions: enrolled ? studio.progressions : [],
    exercises: enrolled ? studio.exercises : studio.exercises.filter((e) => e.is_public_preview),
    favorites: studio.favorites,
    history: studio.history,
    studentId: ctx.userId,
    chordPositions: studio.chordPositions,
  });
}

export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const body = await request.json();
  const parsed = studioActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Studio action payload." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin || ctx.userId === LOCAL_TEST_USER_ID) {
    return jsonWithDeviceCookie(ctx, { success: true, mode: ctx.mode });
  }

  if (parsed.data.action === "toggle_favorite") {
    const { itemType, itemId } = parsed.data;
    const { data: existing } = await admin
      .from("student_favorites")
      .select("id")
      .eq("user_id", ctx.userId)
      .eq("item_type", itemType)
      .eq("item_id", itemId)
      .maybeSingle();

    if (existing) {
      await admin.from("student_favorites").delete().eq("id", existing.id).eq("user_id", ctx.userId);
      return jsonWithDeviceCookie(ctx, { success: true, favorited: false });
    }

    await admin.from("student_favorites").insert({
      user_id: ctx.userId,
      item_type: itemType,
      item_id: itemId,
    });
    return jsonWithDeviceCookie(ctx, { success: true, favorited: true });
  }

  if (parsed.data.action === "save_chord_positions") {
    const { kirtanId, positions } = parsed.data;
    const table = admin.from("student_chord_positions");
    const { error } = Object.keys(positions).length
      ? await table.upsert(
          { user_id: ctx.userId, kirtan_id: kirtanId, positions, updated_at: new Date().toISOString() },
          { onConflict: "user_id,kirtan_id" },
        )
      : await table.delete().eq("user_id", ctx.userId).eq("kirtan_id", kirtanId);
    if (error) {
      console.error("Chord positions could not be stored:", error);
      return NextResponse.json({ error: "Chord positions could not be saved." }, { status: 500 });
    }
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  const { studioSection, itemType, itemId, title, musicalKey, durationSeconds, score } = parsed.data;
  await admin.from("practice_history").insert({
    user_id: ctx.userId,
    studio_section: studioSection,
    item_type: itemType,
    item_id: itemId,
    title,
    musical_key: musicalKey ?? null,
    duration_seconds: durationSeconds,
    score: score ?? null,
  });

  return jsonWithDeviceCookie(ctx, { success: true });
}
