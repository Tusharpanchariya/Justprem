"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Play } from "lucide-react";
import {Journey} from "@/components/student/Journey";
import { ThisWeek } from "@/components/student/ThisWeek";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { PortalBanner, PortalLoadingSkeleton, PortalProgress } from "@/components/student/PortalUI";
import { COURSE_MODULES } from "@/data/courseData";

type ProgressPayload = {
  enrolled:boolean;
  mode: "local_preview" | "authenticated";
  profile?: { fullName?: string; avatarUrl?: string | null };
  overall: {
    totalLessons: number;
    completedLessons: number;
    inProgressLessons: number;
    remainingLessons: number;
    overallPercent: number;
    totalPracticeMinutes: number;
  };
  moduleBreakdown: Array<{
    id: string;
    moduleNumber: string;
    title: string;
    completed: number;
    total: number;
    percent: number;
  }>;
  quizAttempts: Array<{
    id: string;
    quiz_id: string;
    score_percent: number;
    passed: boolean;
    submitted_at: string;
  }>;
  practiceHistory: Array<{
    id: string;
    title: string;
    musical_key: string | null;
    practiced_at: string;
  }>;
  recentLessons: Array<{
    lessonId: string;
    title: string;
    status: string;
    lastAccessedAt: string;
  }>;
  milestones: Array<{
    id: string;
    title: string;
    description: string;
    achieved: boolean;
  }>;
};

export default function StudentProgressPage() {
  const router = useRouter();
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loves, newLoves] = useState(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await studentApiFetch("/api/student/progress", { signal });
      if (res.status === 401) {
        router.push("/auth/login?next=/student/progress");
        return;
      }
      const json = (await res.json()) as ProgressPayload & { error?: string };
      if (!res.ok) {
        setError(json.error || "Unable to load learning progress.");
        return;
      }
      setData(json);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError("Network error while loading progress.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Initial progress hydration is an asynchronous request; updates occur after its response.
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <StudentShell
      studentName={data?.profile?.fullName || "Student"}
      avatarUrl={data?.profile?.avatarUrl}
      mode={data?.mode || "authenticated"}
      pageContext="Learning Progress"
    >
      {loading ? (
        <PortalLoadingSkeleton rows={4} />
      ) : error ? (
        <PortalBanner tone="danger">{error}</PortalBanner>
      ) : data ? (
        <div className="space-y-8">
          {data.enrolled&&<><ThisWeek onLoves={()=>newLoves((n)=>n+1)}/><Journey key={loves}/></>}
          <header>
            <h1 className="font-serif text-3xl leading-tight text-[var(--jp-ink)]">My progress</h1>
            <div className="mt-4 flex max-w-2xl items-center gap-5">
              <span className="font-serif text-5xl text-[var(--jp-copper-ink)]">{data.overall.overallPercent}%</span>
              <div className="flex-1">
                <PortalProgress value={data.overall.overallPercent} label="Course completion" />
                <p className="mt-2 text-base text-[var(--jp-muted)]">
                  {data.overall.completedLessons} of {data.overall.totalLessons} lessons done
                  {data.overall.totalPracticeMinutes > 0 && `, ${data.overall.totalPracticeMinutes} minutes practised`}
                </p>
              </div>
            </div>
          </header>

          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
            <section aria-labelledby="modules-title">
              <h2 id="modules-title" className="pb-2 font-serif text-xl text-[var(--jp-ink)]">Modules</h2>
              <ul className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                {data.moduleBreakdown.map((m) => {
                  const number = Number(m.moduleNumber);
                  const quiz = data.quizAttempts.find((attempt) => attempt.quiz_id === `quiz-module-${number}`);
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/student?module=${number}`}
                        className="flex items-center gap-4 px-2 py-3 transition-colors hover:bg-[var(--jp-surface)]"
                      >
                        <span className="w-5 shrink-0 font-serif text-xl text-[var(--jp-copper-ink)]">{number}</span>
                        <span className="min-w-0 flex-1">
                          <span className="mb-1.5 flex justify-between gap-3 text-base text-[var(--jp-ink)]">
                            {COURSE_MODULES[number - 1]?.title ?? m.title}
                            <span className="shrink-0 text-sm tabular-nums text-[var(--jp-muted)]">
                              {quiz && `Quiz ${quiz.score_percent}%, `}
                              {m.completed} of {m.total}
                            </span>
                          </span>
                          <PortalProgress value={m.percent} label={`Module ${number} completion`} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            <div className="space-y-8">
              <section aria-labelledby="recent-title">
                <h2 id="recent-title" className="pb-2 font-serif text-xl text-[var(--jp-ink)]">Watched last</h2>
                {data.recentLessons.length > 0 ? (
                  <ul className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                    {data.recentLessons.slice(0, 4).map((lesson) => (
                      <li key={lesson.lessonId}>
                        <Link
                          href={`/student/courses/recorded-bhakti-foundation/lessons/${lesson.lessonId}`}
                          prefetch={false}
                          className="flex min-h-11 items-center gap-3 px-2 py-2 text-base text-[var(--jp-ink)] transition-colors hover:bg-[var(--jp-surface)]"
                        >
                          {lesson.status === "completed" ? (
                            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--jp-accent-ink)]" />
                          ) : (
                            <Play aria-hidden="true" className="h-4 w-4 shrink-0 fill-current text-[var(--jp-copper-ink)]" />
                          )}
                          <span className="flex-1">{lesson.title}</span>
                          <span className="text-sm text-[var(--jp-muted)]">
                            {lesson.status === "completed" ? "Done" : "Continue"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="border-t border-[var(--jp-border)] px-2 py-3 text-base text-[var(--jp-muted)]">
                    Lessons you watch will show here.
                  </p>
                )}
              </section>

              <section aria-labelledby="milestones-title">
                <h2 id="milestones-title" className="pb-2 font-serif text-xl text-[var(--jp-ink)]">Milestones</h2>
                <ul className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                  {data.milestones.map((milestone) => (
                    <li key={milestone.id} className="flex min-h-11 items-center gap-3 px-2 py-2 text-base">
                      <CheckCircle2
                        aria-hidden="true"
                        className={`h-5 w-5 shrink-0 ${milestone.achieved ? "text-[var(--jp-accent-ink)]" : "text-[var(--jp-muted)]/40"}`}
                      />
                      <span className={milestone.achieved ? "text-[var(--jp-ink)]" : "text-[var(--jp-muted)]"}>
                        {milestone.description}
                        {milestone.achieved && <span className="sr-only"> Achieved.</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      ) : null}
    </StudentShell>
  );
}
