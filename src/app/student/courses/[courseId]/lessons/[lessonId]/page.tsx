import { WAITING_TEXT } from "@/lib/student/lessonOrder";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveStudentAccess } from "@/lib/student/studentContext";
import { buildLessonPlayerViewModel } from "@/lib/student/viewModels";
import { LessonPlayerClient } from "@/components/student/LessonPlayerClient";
import { COURSES, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { StudentShell } from "@/components/student/StudentShell";
import { DeviceLimitView } from "@/components/student/DeviceLimitView";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ courseId: string }> }): Promise<Metadata> {
  const { courseId } = await params;
  return { title: `${(COURSES[courseId] ?? COURSES[LEVEL_1_ID]).name} | JustPrem` };
}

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

  if (result.status === "waiting") {
    return (
      <StudentShell studentName={access.profile.fullName} mode={access.mode}>
        <div className="border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 sm:p-8">
          <p className="font-serif text-xl leading-snug text-[var(--jp-ink)]">{WAITING_TEXT}</p>
          <Link href={courseId === LEVEL_2_ID ? "/student?course=level-2" : "/student"} className="jp-button jp-button--primary mt-5">Back to my lesson</Link>
        </div>
      </StudentShell>
    );
  }

  if (result.status === "forbidden") {
    return (
      <StudentShell studentName={access.profile.fullName} mode={access.mode}>
        <div className="rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-sm">
          <p className="font-medium text-[var(--jp-ink)]">
            Active enrollment in the course is required to view this lesson.
          </p>
          <Link
            href={(COURSES[courseId] ?? COURSES[LEVEL_1_ID]).route}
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
