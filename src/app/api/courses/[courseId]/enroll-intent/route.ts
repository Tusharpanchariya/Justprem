import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { isCourseComingSoon } from "@/lib/courseAvailability";
import { ensureStudentProfileAndRole } from "@/lib/auth/accountGuards";
import { BOOK_ID, isCourseProduct, isLevel2, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID } from "@/lib/coursePricing";

export async function POST(
  _request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const { courseId } = await context.params;

    if (!isCourseProduct(courseId)) {
      return NextResponse.json({ error: "Unknown course identifier." }, { status: 404 });
    }

    if (isCourseComingSoon(courseId)) {
      return NextResponse.json(
        { error: "This course is not open for enrollment yet." },
        { status: 410 },
      );
    }

    const { supabase, user, roles } = await getAuthenticatedStudent();
    // Pay first, the account is made afterwards with the email of the payment.
    if (!user) return NextResponse.json({ authorized: true, courseId, student: null });

    await ensureStudentProfileAndRole(supabase, user);

    const [{ data: owned }, { data: profile }] = await Promise.all([
      supabase
        .from("course_enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        // The book is part of Level 1, and nobody needs both options of Level 2.
        .in("course_id", courseId === BOOK_ID ? [BOOK_ID, LEVEL_1_ID] : isLevel2(courseId) ? [LEVEL_2_ID, LEVEL_2_RECORDED_ID] : [courseId])
        .limit(1),
      supabase
        .from("profiles")
        .select("full_name, email, phone")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (owned?.length) return NextResponse.json({ authorized: false, courseId, alreadyEnrolled: true });

    return NextResponse.json({
      authorized: true,
      courseId,
      student: {
        id: user.id,
        email: profile?.email || user.email || "",
        fullName: profile?.full_name || "",
        phone: profile?.phone || "",
        roles: roles.length > 0 ? roles : ["student"],
      },
    });
  } catch (error) {
    console.error("Course enroll-intent error:", error);
    return NextResponse.json({ error: "Unable to verify enrollment authorization." }, { status: 500 });
  }
}

