import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { isCourseComingSoon } from "@/lib/courseAvailability";
import { ensureStudentProfileAndRole } from "@/lib/auth/accountGuards";

const KNOWN_COURSE_ROUTES: Record<string, string> = {
  "recorded-bhakti-foundation": "/sound-of-devotion/recorded-foundation",
  "2-months-bhakti-foundation": "/sound-of-devotion/level-2",
};

export async function POST(
  _request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const { courseId } = await context.params;
    const courseRoute = KNOWN_COURSE_ROUTES[courseId] || "/sound-of-devotion";

    if (!KNOWN_COURSE_ROUTES[courseId]) {
      return NextResponse.json({ error: "Unknown course identifier." }, { status: 404 });
    }

    if (isCourseComingSoon(courseId)) {
      return NextResponse.json(
        { error: "This course is not open for enrollment yet." },
        { status: 410 },
      );
    }

    const { supabase, user, roles } = await getAuthenticatedStudent();
    if (!user) {
      const next = `${courseRoute}?enroll=1`;
      return NextResponse.json(
        {
          error: "Please sign in or create your student account to enroll.",
          loginUrl: `/auth/login?next=${encodeURIComponent(next)}&course=${encodeURIComponent(courseId)}`,
        },
        { status: 401 },
      );
    }

    await ensureStudentProfileAndRole(supabase, user);

    const [{ data: enrollment }, { data: profile }] = await Promise.all([
      supabase
        .from("course_enrollments")
        .select("id, status, enrolled_at")
        .eq("user_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name, email, phone")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (enrollment?.status === "active") {
      return NextResponse.json(
        {
          error: "You are already enrolled in this course.",
          alreadyEnrolled: true,
          enrollment,
        },
        { status: 409 },
      );
    }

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

