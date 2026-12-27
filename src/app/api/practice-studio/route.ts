import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient, createSupabaseServerClient, getAuthenticatedStudent } from "@/lib/supabase/server";
import { getStudentStudioData } from "@/lib/student/studentRepository";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const publicPracticeActionSchema = z.object({
  action: z.literal("log_practice"),
  studioSection: z.enum([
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
});

export async function GET() {
  let userId: string = LOCAL_TEST_USER_ID;
  let authenticated = false;

  try {
    // Only the id is needed here, so skip the extra trip for roles.
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      userId = data.user.id;
      authenticated = true;
    }
  } catch {
    // Public studio browsing still works without an active session.
  }

  const studio = await getStudentStudioData(userId);

  return NextResponse.json({
    authenticated,
    scales: studio.scales,
    ragas: studio.ragas,
    chords: studio.chords,
    progressions: studio.progressions,
    exercises: studio.exercises,
    history: studio.history,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = publicPracticeActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Studio action payload." }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const auth = await getAuthenticatedStudent();
    if (auth.user) {
      userId = auth.user.id;
    }
  } catch {
    userId = null;
  }

  const admin = createSupabaseAdminClient();
  if (!admin || !userId || userId === LOCAL_TEST_USER_ID) {
    return NextResponse.json({ success: true, persisted: false });
  }

  const { studioSection, itemType, itemId, title, musicalKey, durationSeconds, score } = parsed.data;
  await admin.from("practice_history").insert({
    user_id: userId,
    studio_section: studioSection,
    item_type: itemType,
    item_id: itemId,
    title,
    musical_key: musicalKey ?? null,
    duration_seconds: durationSeconds,
    score: score ?? null,
  });

  return NextResponse.json({ success: true, persisted: true });
}
