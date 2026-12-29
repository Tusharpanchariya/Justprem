"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import type { DashboardData } from "@/components/student/CourseDashboardClient";
import { QuizRunner } from "@/components/student/QuizRunner";
import { PortalBanner, PortalEmptyState, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading, PortalSurface } from "@/components/student/PortalUI";
import { moduleTitle } from "@/data/courseData";
import { studentApiFetch } from "@/lib/student/clientDataCache";

/** Every quiz of the course, grouped by module. */
export default function StudentQuizzesPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [openQuizId, setOpenQuizId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/dashboard", { signal: controller.signal });
        if (response.status === 401) return router.push("/auth/login?next=/student/quizzes");
        if (!response.ok) throw new Error();
        setData((await response.json()) as DashboardData);
      } catch {
        if (!controller.signal.aborted) setError("The quizzes could not be loaded. Please reload the page.");
      }
    })();
    return () => controller.abort();
  }, [router]);

  return (
    <StudentShell
      studentName={data?.profile.fullName || "Student"}
      avatarUrl={data?.profile.avatarUrl}
      mode={data?.mode || "authenticated"}
      initialTheme={data?.settings.theme || "light"}
      pageContext="Quizzes"
    >
      <div className="space-y-8">
        <PortalPageHeading
          eyebrow="Module & Lesson Assessments"
          title="Quizzes"
          description="Check your musical understanding across each module. The short quiz of a lesson opens the next one, whatever your score."
        />

        {error ? (
          <PortalBanner tone="danger">{error}</PortalBanner>
        ) : !data ? (
          <PortalLoadingSkeleton rows={4} />
        ) : !data.enrolled ? (
          <PortalEmptyState
            title="The quizzes open with the course"
            action={<PortalLinkButton href="/sound-of-devotion/recorded-foundation" size="sm">View the course</PortalLinkButton>}
          />
        ) : (
          data.modules
            .filter((module) => module.quizzes.length > 0)
            .map((module) => (
              <section key={module.id} aria-labelledby={`quizzes-${module.id}`}>
                <h2 id={`quizzes-${module.id}`} className="font-serif text-xl text-[var(--jp-ink)] sm:text-2xl">
                  <span className="mr-3 text-[var(--jp-copper-ink)]">{Number(module.module_number)}</span>
                  {moduleTitle(module)}
                </h2>
                <div className="mt-3 space-y-3">
                  {module.quizzes.map((quiz) => {
                    const open = openQuizId === quiz.id;
                    return (
                      <div key={quiz.id}>
                        <PortalSurface>
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => setOpenQuizId(open ? null : quiz.id)}
                            className="flex min-h-16 w-full cursor-pointer items-center gap-4 px-5 py-4 text-left"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-base font-semibold text-[var(--jp-ink)]">{quiz.title}</span>
                              <span className="mt-0.5 block text-sm text-[var(--jp-muted)]">
                                {quiz.questionCount} {quiz.questionCount === 1 ? "question" : "questions"}
                              </span>
                            </span>
                            <ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 text-[var(--jp-muted)] transition-transform ${open ? "rotate-180" : ""}`} />
                          </button>
                        </PortalSurface>
                        {open && (
                          <div className="mt-3">
                            <QuizRunner quizId={quiz.id} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
        )}
      </div>
    </StudentShell>
  );
}
