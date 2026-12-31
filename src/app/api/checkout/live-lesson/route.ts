import { NextResponse } from "next/server";
import { z } from "zod";
import { visitorInIndia } from "@/lib/academy/courseCheckout";
import { LessonError, startLessonPayment, startPackPayment } from "@/lib/academy/liveLessons";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { requireStudentApi } from "@/lib/student/apiAuth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const pay = { paymentMethod: z.enum(["paypal", "upi"]), accepted: z.literal(true) };
const schema = z.union([z.object({ lessonId: z.uuid(), ...pay }), z.object({ packId: z.string().max(40), ...pay })]);

/** Prepares the payment of a package, or of one lesson that is agreed. The answer goes to the same payment steps as every other order. */
export async function POST(request: Request) {
  if (!LIVE_LESSONS_ENABLED) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please accept the terms, then pay." }, { status: 400 });
  const { userId, profile } = auth.ctx;
  if (!checkRateLimit(`live-lesson-payment:${userId}`, 20, 3_600_000).allowed) return NextResponse.json({ error: "Please try again later." }, { status: 429 });
  const db = createSupabaseAdminClient();
  if (!db) return NextResponse.json({ error: "Payments are not connected at the moment. Please try again later." }, { status: 503 });
  try {
    const student = { id: userId, email: profile.email, name: profile.fullName };
    const { data } = parsed;
    return NextResponse.json(await ("packId" in data
      ? startPackPayment(db, student, auth.ctx.enrolledCourseIds, data.packId, data.paymentMethod, visitorInIndia(request))
      : startLessonPayment(db, student, data.lessonId, data.paymentMethod, visitorInIndia(request))));
  } catch (error) {
    if (error instanceof LessonError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error(error);
    return NextResponse.json({ error: "The payment could not be prepared. Please try again." }, { status: 500 });
  }
}
