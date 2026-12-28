import { NextResponse } from "next/server";
import { z } from "zod";
import { grantCourse, signInStudent, withDevice } from "@/lib/academy/access";
import { CODE_CLOSED_TEXT, CODE_USED_TEXT, findCourseCode } from "@/lib/academy/codes";
import { COURSE_OPEN_TEXT, courseHome } from "@/lib/academy/courseHome";
import { emailSchema, fullNameSchema } from "@/lib/auth/validation";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";

export const maxDuration = 60;

const schema = z.object({ code: z.string().max(100), name: fullNameSchema, email: emailSchema });

/** "I have a code": a free code opens the course at once, any other one leads to the payment step. */
export async function POST(request: Request) {
  const limit = checkRateLimit(`course-code:${getClientIp(request)}`, 8, 15 * 60_000);
  if (!limit.allowed) return NextResponse.json({ error: `Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minutes and try again.` }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please fill in your name, email and code." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Codes do not work at the moment. Please try again later." }, { status: 503 });

  try {
    const { user } = await getAuthenticatedStudent();
    const email = user?.email?.toLowerCase() ?? parsed.data.email;
    const found = await findCourseCode(admin, parsed.data.code, email);
    if ("error" in found) return NextResponse.json({ error: found.error }, { status: 400 });
    const { code, courseId, percentOff } = found.code;
    if (percentOff < 100) return NextResponse.json({ pay: { courseId, code } });

    const { data: state } = await admin.rpc("use_course_code", { p_code: code, p_email: email, p_user_id: user?.id ?? null });
    if (state !== "ok") return NextResponse.json({ error: state === "used" ? CODE_USED_TEXT : CODE_CLOSED_TEXT }, { status: 400 });

    let granted: Awaited<ReturnType<typeof grantCourse>>;
    try {
      granted = await grantCourse(admin, { email, name: parsed.data.name, userId: user?.id, courseId, source: "code", reason: code });
    } catch (error) {
      // Nothing was opened, so the code stays free for this person.
      await admin.from("course_code_uses").delete().eq("code", code).eq("email", email);
      throw error;
    }
    if (user) return NextResponse.json({ message: COURSE_OPEN_TEXT, next: courseHome(courseId) });
    // Only a brand-new account opens right here. Anyone else gets the link by email.
    const signedIn = granted.isNew ? await signInStudent(admin, granted.userId, courseId, request).catch(() => null) : null;
    return withDevice(
      NextResponse.json({
        message: COURSE_OPEN_TEXT,
        next: signedIn?.next ?? null,
        note: signedIn ? null : granted.already ? "You had this course already. Sign in to open it." : "We have sent you an email. The button in it opens your first lesson.",
      }),
      signedIn,
    );
  } catch (error) {
    console.error("Course code:", error);
    return NextResponse.json({ error: "Your course could not be opened just now. Please try again in a moment." }, { status: 500 });
  }
}
