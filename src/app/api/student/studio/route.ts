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

  const enrolled = ctx.isEnrolledInCourse("recorded-bhakti-foundation");
  const studio = await getStudentStudioData(ctx.userId);

  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile: {
      fullName: ctx.profile.fullName,
      avatarUrl: ctx.profile.avatarUrl,
    },
    enrolled,
    kirtans: enrolled ? studio.kirtans : studio.kirtans.filter((k) => k.is_public_preview),
    scales: enrolled ? studio.scales : studio.scales.filter((s) => s.is_public_preview),
    ragas: enrolled ? studio.ragas : studio.ragas.filter((r) => r.is_public_preview),
    chords: enrolled ? studio.chords : [],
    progressions: enrolled ? studio.progressions : [],
    exercises: enrolled ? studio.exercises : studio.exercises.filter((e) => e.is_public_preview),
    favorites: studio.favorites,
    history: studio.history,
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
