import { redirect } from "next/navigation";
import { CourseOfferProvider } from "@/hooks/useCourseOffer";
import { isCourseOfferActive } from "@/lib/coursePricing";
import { resolveStudentAccess } from "@/lib/student/studentContext";
import { buildDashboardViewModel } from "@/lib/student/viewModels";
import { CourseDashboardClient } from "@/components/student/CourseDashboardClient";
import { StudentShell } from "@/components/student/StudentShell";
import { DeviceLimitView } from "@/components/student/DeviceLimitView";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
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

  const initialData = await buildDashboardViewModel(access, "recorded-bhakti-foundation");
  return (
    <CourseOfferProvider active={isCourseOfferActive()}>
      <CourseDashboardClient initialData={initialData} />
    </CourseOfferProvider>
  );
}
