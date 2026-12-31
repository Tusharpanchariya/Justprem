import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { isCourseComingSoon } from "@/lib/courseAvailability";

const KNOWN_COURSE_ROUTES: Record<string, string> = {
  "recorded-bhakti-foundation": "/sound-of-devotion/recorded-foundation",
  "2-months-bhakti-foundation": "/sound-of-devotion/level-2",
  "level-2-recorded": "/sound-of-devotion/level-2",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const { courseId } = await context.params;
    const courseRoute = KNOWN_COURSE_ROUTES[courseId] || "/sound-of-devotion";

    if (isCourseComingSoon(courseId)) {
      return NextResponse.json({
        courseId,
        available: false,
        comingSoon: true,
        authenticated: false,
        enrolled: false,
      });
    }

    const { supabase, user } = await getAuthenticatedStudent();
    if (!user) {
      const next = `${courseRoute}?enroll=1`;
      return NextResponse.json({
        courseId,
        available: true,
        authenticated: false,
        enrolled: false,
        loginUrl: `/auth/login?next=${encodeURIComponent(next)}&course=${encodeURIComponent(courseId)}`,
      });
    }

    const { data: enrollment } = await supabase
      .from("course_enrollments")
      .select("id, status, enrolled_at")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle();

    const isActive = enrollment?.status === "active";

    return NextResponse.json({
      courseId,
      available: true,
      authenticated: true,
      studentId: user.id,
      enrolled: isActive,
      enrollmentStatus: enrollment?.status ?? null,
    });
  } catch (error) {
    console.error("Enrollment status check error:", error);
    return NextResponse.json({ error: "Unable to verify course enrollment status." }, { status: 500 });
  }
}

