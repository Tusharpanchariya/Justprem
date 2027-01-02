import { redirect } from "next/navigation";
import { resolveStudentAccess } from "@/lib/student/studentContext";
import { LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { buildDashboardViewModel, hasLevel2Lessons } from "@/lib/student/viewModels";
import { CourseDashboardClient } from "@/components/student/CourseDashboardClient";
import { StudentShell } from "@/components/student/StudentShell";
import { DeviceLimitView } from "@/components/student/DeviceLimitView";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const access = await resolveStudentAccess();

  if (!access.authorized) {
    if (access.reason === "device_limit_reached" || access.reason === "device_revoked") {
      return (
        <StudentShell studentName="Student" mode="authenticated">
          <DeviceLimitView initialDevices={access.devices ?? []} nextPath="/student" />
        </StudentShell>
      );
    }
    redirect("/auth/login?next=/student");
  }

  // Who only has Level 2 lands in it. Who has both chooses, and ?course=level-2 opens the second one.
  const level2 = await hasLevel2Lessons(access);
  const inLevel2 = level2 && ((await searchParams).course === "level-2" || !access.isEnrolledInCourse(LEVEL_1_ID));
  const initialData = await buildDashboardViewModel(access, inLevel2 ? LEVEL_2_ID : LEVEL_1_ID);
  return <CourseDashboardClient key={initialData.course.id} initialData={initialData} level2Ready={level2} />;
}
