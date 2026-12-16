"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Clock, Music, TrendingUp } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBadge,
  PortalBanner,
  PortalEmptyState,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalProgress,
  PortalSurface,
} from "@/components/student/PortalUI";

type ProgressPayload = {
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

const QUIZ_LABELS: Record<string, string> = {
  "quiz-module-1": "Module 01 · The Awakening of Sound",
  "quiz-module-2": "Module 02 · Meet Your Harmonium",
  "quiz-module-3": "Module 03 · Find Your Voice",
  "quiz-module-4": "Module 04 · Scales & Chords",
  "quiz-module-5": "Module 05 · Your First Kirtan",
};

export default function StudentProgressPage() {
  const router = useRouter();
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await studentApiFetch("/api/student/progress", { signal }, { ttlMs: 8_000 });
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
          <PortalPageHeading
            eyebrow="Learning Analytics"
            title="My Progress"
            description="A calm reflection of your steady steps across modules, practice studio sessions, and comprehension checks."
            actions={
              <PortalLinkButton href="/student" variant="secondary" size="sm">
                Return to Course
              </PortalLinkButton>
            }
          />

          {/* Single Unified Stat Strip with Hairline Dividers */}
          <PortalSurface className="grid grid-cols-2 divide-x divide-y divide-[var(--jp-border)] lg:grid-cols-4 lg:divide-y-0">
            <div className="p-4 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-muted)]">
                Course Completion
              </p>
              <p className="mt-2 font-serif text-2xl text-[var(--jp-ink)] sm:text-3xl">
                <span className="jp-notation">{data.overall.overallPercent}%</span>
              </p>
              <p className="mt-1 text-xs text-[var(--jp-muted)]">
                {data.overall.completedLessons} of {data.overall.totalLessons} lessons
              </p>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-muted)]">
                In Progress
              </p>
              <p className="jp-notation mt-2 font-serif text-2xl text-[var(--jp-copper-ink)] sm:text-3xl">
                {data.overall.inProgressLessons}
              </p>
              <p className="mt-1 text-xs text-[var(--jp-muted)]">Active lessons</p>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-muted)]">
                Remaining
              </p>
              <p className="jp-notation mt-2 font-serif text-2xl text-[var(--jp-ink)] sm:text-3xl">
                {data.overall.remainingLessons}
              </p>
              <p className="mt-1 text-xs text-[var(--jp-muted)]">Lessons ahead</p>
            </div>
            <div className="p-4 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-muted)]">
                Studio Practice
              </p>
              <p className="jp-notation mt-2 font-serif text-2xl text-[var(--jp-accent)] sm:text-3xl">
                {data.overall.totalPracticeMinutes} min
              </p>
              <p className="mt-1 text-xs text-[var(--jp-muted)]">Logged time</p>
            </div>
          </PortalSurface>

          {/* Module Breakdown */}
          <PortalSurface as="section" className="p-6 sm:p-8">
            <div className="flex items-center gap-2.5 border-b border-[var(--jp-border)] pb-4">
              <TrendingUp className="h-4 w-4 text-[var(--jp-accent)]" />
              <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Module-by-Module Progress</h2>
            </div>

            <div className="mt-6 space-y-5">
              {data.moduleBreakdown.map((m) => (
                <div key={m.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-[var(--jp-ink)]">
                      <span className="jp-notation mr-2 text-xs font-semibold text-[var(--jp-copper-ink)]">
                        Module {m.moduleNumber}
                      </span>
                      {m.title}
                    </span>
                    <span className="jp-notation text-xs text-[var(--jp-muted)]">
                      {m.completed}/{m.total} lessons ({m.percent}%)
                    </span>
                  </div>
                  <PortalProgress value={m.percent} label={`Module ${m.moduleNumber} completion`} />
                </div>
              ))}
            </div>
          </PortalSurface>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Milestones */}
            <PortalSurface as="section" className="p-6">
              <div className="flex items-center gap-2 border-b border-[var(--jp-border)] pb-4">
                <Award className="h-4 w-4 text-[var(--jp-copper-ink)]" />
                <h2 className="font-serif text-xl text-[var(--jp-ink)]">Learning Milestones</h2>
              </div>
              <div className="mt-2 divide-y divide-[var(--jp-border)]">
                {data.milestones.map((ms) => (
                  <div key={ms.id} className="flex items-start gap-3.5 py-4 text-sm">
                    <CheckCircle2
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        ms.achieved ? "text-[var(--jp-accent)]" : "text-[var(--jp-muted)]/35"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[var(--jp-ink)]">{ms.title}</p>
                        {ms.achieved && <PortalBadge variant="sage">Achieved</PortalBadge>}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">{ms.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </PortalSurface>

            {/* Quizzes, Practice & Recent Lessons */}
            <div className="space-y-6">
              <PortalSurface as="section" className="p-6">
                <h2 className="border-b border-[var(--jp-border)] pb-3 font-serif text-xl text-[var(--jp-ink)]">
                  Recent Quiz Scores
                </h2>
                <div className="mt-2 divide-y divide-[var(--jp-border)] text-sm">
                  {data.quizAttempts.map((qa) => (
                    <div key={qa.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <span className="font-medium text-[var(--jp-ink)]">
                        {QUIZ_LABELS[qa.quiz_id] || qa.quiz_id}
                      </span>
                      <PortalBadge variant={qa.passed ? "sage" : "copper"}>
                        <span className="jp-notation">{qa.score_percent}%</span> · {qa.passed ? "Passed" : "Review"}
                      </PortalBadge>
                    </div>
                  ))}
                  {data.quizAttempts.length === 0 && (
                    <div className="pt-3">
                      <PortalEmptyState
                        title="No quiz attempts yet"
                        description="Test your understanding in the Quizzes section anytime."
                        action={
                          <PortalLinkButton href="/student/quizzes" variant="secondary" size="sm">
                            Open Quizzes
                          </PortalLinkButton>
                        }
                      />
                    </div>
                  )}
                </div>
              </PortalSurface>

              <PortalSurface as="section" className="p-6">
                <div className="flex items-center gap-2 border-b border-[var(--jp-border)] pb-3">
                  <Clock className="h-4 w-4 text-[var(--jp-copper-ink)]" />
                  <h2 className="font-serif text-xl text-[var(--jp-ink)]">Recently Accessed Lessons</h2>
                </div>
                <div className="mt-2 divide-y divide-[var(--jp-border)] text-sm">
                  {data.recentLessons.map((rl) => (
                    <Link
                      key={rl.lessonId}
                      href={`/student/courses/recorded-bhakti-foundation/lessons/${rl.lessonId}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 transition-colors hover:text-[var(--jp-accent)]"
                    >
                      <span className="font-medium text-[var(--jp-ink)]">{rl.title}</span>
                      <span className="text-xs capitalize text-[var(--jp-muted)]">
                        {rl.status.replace("_", " ")}
                      </span>
                    </Link>
                  ))}
                  {data.recentLessons.length === 0 && (
                    <p className="py-4 text-xs text-[var(--jp-muted)]">
                      Open any lesson from My Courses to begin tracking your journey.
                    </p>
                  )}
                </div>
              </PortalSurface>

              {data.practiceHistory.length > 0 && (
                <PortalSurface as="section" className="p-6">
                  <div className="flex items-center gap-2 border-b border-[var(--jp-border)] pb-3">
                    <Music className="h-4 w-4 text-[var(--jp-accent)]" />
                    <h2 className="font-serif text-xl text-[var(--jp-ink)]">Recent Studio Sessions</h2>
                  </div>
                  <div className="mt-2 divide-y divide-[var(--jp-border)] text-xs">
                    {data.practiceHistory.slice(0, 6).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                        <span className="font-medium text-[var(--jp-ink)]">{item.title}</span>
                        <span className="jp-notation text-[var(--jp-muted)]">
                          {item.musical_key || "Practice"}
                        </span>
                      </div>
                    ))}
                  </div>
                </PortalSurface>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </StudentShell>
  );
}
