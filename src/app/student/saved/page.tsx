"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { LessonThumb } from "@/components/learning/LessonThumb";
import type { DashboardData } from "@/components/student/CourseDashboardClient";
import { PortalBanner, PortalEmptyState, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading } from "@/components/student/PortalUI";
import { SaveLessonButton } from "@/components/student/SaveLessonButton";
import { StudentShell } from "@/components/student/StudentShell";
import { moduleTitle } from "@/data/courseData";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { useSavedLessons } from "@/lib/student/savedLessons";

/** The lessons a student marked to find again, in course order. */
export default function SavedLessonsPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const saved = useSavedLessons();

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/dashboard", { signal: controller.signal });
        if (response.status === 401) return router.push("/auth/login?next=/student/saved");
        if (!response.ok) throw new Error();
        setData((await response.json()) as DashboardData);
      } catch {
        if (!controller.signal.aborted) setError("Your saved lessons could not be loaded. Please reload the page.");
      }
    })();
    return () => controller.abort();
  }, [router]);

  const lessons = data && saved
    ? data.modules.flatMap((module) =>
        module.lessons.filter((lesson) => saved.has(lesson.id) && lesson.status !== "Locked").map((lesson) => ({ ...lesson, module: moduleTitle(module) })),
      )
    : null;

  return (
    <StudentShell
      studentName={data?.profile.fullName || "Student"}
      avatarUrl={data?.profile.avatarUrl}
      mode={data?.mode || "authenticated"}
      initialTheme={data?.settings.theme || "light"}
      pageContext="Saved Lessons"
    >
      <div className="space-y-8">
        <PortalPageHeading title="Saved lessons" description="Lessons you marked to find again." />

        {error ? (
          <PortalBanner tone="danger">{error}</PortalBanner>
        ) : !lessons ? (
          <PortalLoadingSkeleton rows={3} />
        ) : lessons.length === 0 ? (
          <PortalEmptyState
            icon={<Bookmark className="h-5 w-5" />}
            title="No saved lessons yet"
            description="Press the bookmark beside a lesson, and it will wait for you here."
            action={<PortalLinkButton href="/student" size="sm">My Courses</PortalLinkButton>}
          />
        ) : (
          <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((lesson) => {
              const href = `/student/courses/${data!.course.id}/lessons/${lesson.id}`;
              return (
                <li key={lesson.id} className="min-w-0">
                  <Link href={href} prefetch={false} tabIndex={-1} aria-hidden="true" className="relative block aspect-video overflow-hidden bg-[#1C2F29]">
                    <LessonThumb number={lesson.lesson_number} sizes="(min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw" />
                  </Link>
                  <div className="flex items-start pt-1">
                    <Link href={href} prefetch={false} className="min-w-0 flex-1 py-2 text-base leading-snug text-[var(--jp-ink)] hover:text-[var(--jp-copper-ink)]">
                      <span className="mr-2 font-serif text-[var(--jp-copper-ink)]">{lesson.lesson_number}</span>
                      {lesson.title}
                      <span className="mt-0.5 block text-sm text-[var(--jp-muted)]">{lesson.module}</span>
                    </Link>
                    <SaveLessonButton compact lessonId={lesson.id} title={lesson.title} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </StudentShell>
  );
}
