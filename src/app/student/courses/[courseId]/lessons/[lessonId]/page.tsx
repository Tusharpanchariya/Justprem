import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveStudentAccess } from "@/lib/student/studentContext";
import { buildLessonPlayerViewModel } from "@/lib/student/viewModels";
import { LessonPlayerClient } from "@/components/student/LessonPlayerClient";
import { StudentShell } from "@/components/student/StudentShell";
import { DeviceLimitView } from "@/components/student/DeviceLimitView";

export const dynamic = "force-dynamic";

export default async function LessonPlayerPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;
  const access = await resolveStudentAccess();

  if (!access.authorized) {
    if (access.reason === "device_limit_reached" || access.reason === "device_revoked") {
      return (
        <StudentShell studentName="Student" mode="authenticated">
          <DeviceLimitView
            initialDevices={access.devices ?? []}
            nextPath={`/student/courses/${courseId}/lessons/${lessonId}`}
          />
        </StudentShell>
      );
    }
    redirect(
      `/auth/login?next=${encodeURIComponent(`/student/courses/${courseId}/lessons/${lessonId}`)}`,
    );
  }

  const result = await buildLessonPlayerViewModel(access, courseId, lessonId);

  if (result.status === "not_found") {
    return (
      <StudentShell studentName={access.profile.fullName} mode={access.mode}>
        <div className="rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-sm">
          <p className="font-medium text-[var(--jp-ink)]">Lesson not found.</p>
          <Link href="/student" className="mt-3 inline-block text-xs text-[var(--jp-copper-ink)] underline">
            Return to My Courses
          </Link>
        </div>
      </StudentShell>
    );
  }

  if (result.status === "forbidden") {
    return (
      <StudentShell studentName={access.profile.fullName} mode={access.mode}>
        <div className="rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-sm">
          <p className="font-medium text-[var(--jp-ink)]">
            Active enrollment in the 108 Harmonium Course is required to view this lesson.
          </p>
          <Link
            href="/sound-of-devotion/recorded-foundation"
            className="mt-3 inline-block text-xs text-[var(--jp-copper-ink)] underline"
          >
            View Course Enrollment
          </Link>
        </div>
      </StudentShell>
    );
  }

  return <LessonPlayerClient initialData={result.data} />;
}
