"use client";

import { LessonThumb } from "@/components/learning/LessonThumb";
import Link from "next/link";
import { memo, useState } from "react";
import { ENROLL_URL } from "@/lib/coursePricing";
import { WAITING_TEXT } from "@/lib/student/lessonOrder";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ListChecks,
  Lock,
  PlayCircle,
} from "lucide-react";
import { PortalProgress } from "@/components/student/PortalUI";

export type OutlineLessonItem = {
  id: string;
  lesson_number: string;
  title: string;
  lesson_type: string;
  duration_seconds: number;
  /** "Waiting" opens after the lesson before it; "Locked" needs the course. */
  status: "Completed" | "In Progress" | "Not Started" | "Waiting" | "Locked";
};

export type OutlineModuleItem = {
  id: string;
  module_number: string;
  title: string;
  lessons: OutlineLessonItem[];
};

const formatMins = (secs: number) => (secs ? `${Math.max(1, Math.round(secs / 60))}m` : "");

export const LessonCurriculum = memo(function LessonCurriculum({
  courseId,
  outline,
  activeLessonId,
  switchingToId,
  expandedModules,
  onToggleModule,
  onSelectLesson,
  variant = "sidebar",
}: {
  courseId: string;
  outline: OutlineModuleItem[];
  activeLessonId: string;
  switchingToId: string | null;
  expandedModules: Record<string, boolean>;
  onToggleModule: (moduleId: string) => void;
  onSelectLesson: (lessonId: string) => void;
  variant?: "sidebar" | "inline";
}) {
  const [askedId, setAskedId] = useState<string | null>(null);
  const totalLessonsCount = outline.reduce((acc, m) => acc + m.lessons.length, 0);
  const completedCount = outline.reduce(
    (acc, m) => acc + m.lessons.filter((l) => l.status === "Completed").length,
    0,
  );
  const percent = totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;
  const highlightedId = switchingToId || activeLessonId;
  const isSidebar = variant === "sidebar";

  const Wrapper = isSidebar ? "aside" : "div";

  return (
    <Wrapper
      aria-label="Course curriculum outline"
      className={
        isSidebar
          ? "w-full shrink-0 border-t border-[var(--jp-border)] bg-[var(--jp-surface)] xl:w-[368px] xl:border-l xl:border-t-0"
          : "w-full overflow-hidden rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)]"
      }
    >
      <div className="border-b border-[var(--jp-border)] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-[var(--jp-accent-ink)]" />
            <span className="font-serif text-base text-[var(--jp-ink)]">Course Curriculum</span>
          </div>
          <span className="jp-notation text-xs text-[var(--jp-muted)]">
            {completedCount}/{totalLessonsCount} · {percent}%
          </span>
        </div>
        <div className="mt-2.5">
          <PortalProgress value={percent} label="Course curriculum completion" />
        </div>
      </div>

      <div
        className={`divide-y divide-[var(--jp-border)] ${
          isSidebar ? "overflow-y-auto xl:max-h-[calc(100vh-8.75rem)]" : ""
        }`}
      >
        {outline.map((mod) => {
          const modExpanded = Boolean(expandedModules[mod.id]);
          const modDone = mod.lessons.filter((l) => l.status === "Completed").length;

          return (
            <div key={mod.id}>
              <button
                type="button"
                onClick={() => onToggleModule(mod.id)}
                aria-expanded={modExpanded}
                className="flex w-full items-center justify-between gap-3 bg-[var(--jp-surface-soft)]/55 px-5 py-3.5 text-left transition-colors hover:bg-[var(--jp-surface-soft)]"
              >
                <div className="min-w-0">
                  <p className="jp-notation text-[11px] font-semibold uppercase tracking-wider text-[var(--jp-copper-ink)]">
                    Module {mod.module_number} · {modDone}/{mod.lessons.length}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-[var(--jp-ink)]">
                    {mod.title}
                  </p>
                </div>
                {modExpanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                )}
              </button>

              {modExpanded && (
                <div className="divide-y divide-[var(--jp-border)]/70">
                  {mod.lessons.map((l) => {
                    const isPlaying = l.id === highlightedId;
                    const isCompleted = l.status === "Completed";
                    const isLocked = l.status === "Locked" || l.status === "Waiting";

                    const itemRow = (
                      <div
                        className={`flex items-start gap-3 px-5 py-3.5 text-xs transition-colors ${
                          isPlaying
                            ? "border-l-[3px] border-[var(--jp-accent)] bg-[var(--jp-sage)]/55 font-medium"
                            : isLocked
                              ? "opacity-55"
                              : "hover:bg-[var(--jp-bg)]/80"
                        }`}
                      >
                        {isLocked ? (
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                        ) : isCompleted ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jp-accent-ink)]" />
                        ) : (
                          <PlayCircle
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isPlaying ? "text-[var(--jp-copper-ink)]" : "text-[var(--jp-muted)]"
                            }`}
                          />
                        )}

                        <span className="relative aspect-video w-24 shrink-0 overflow-hidden bg-[#1C2F29]">
                          <LessonThumb lessonId={l.id} sizes="96px" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] leading-snug text-[var(--jp-ink)]">
                            <span className="jp-notation mr-1.5 text-xs text-[var(--jp-copper-ink)]">
                              {l.lesson_number}
                            </span>
                            {l.title}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--jp-muted)]">
                            <span className="capitalize">{l.lesson_type}</span>
                            {l.duration_seconds > 0 && (
                              <span className="jp-notation inline-flex items-center gap-0.5">
                                <Clock className="h-3 w-3" />
                                {formatMins(l.duration_seconds)}
                              </span>
                            )}
                            {isPlaying && (
                              <span className="font-semibold text-[var(--jp-copper-ink)]">
                                {switchingToId === l.id ? "· Loading..." : "· Active"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );

                    if (l.status === "Waiting") {
                      return (
                        <div key={l.id}>
                          <button
                            type="button"
                            onClick={() => setAskedId(l.id)}
                            aria-label={`${l.lesson_number} ${l.title}, not open yet`}
                            className="block w-full cursor-pointer text-left"
                          >
                            {itemRow}
                          </button>
                          {askedId === l.id && (
                            <p role="status" className="px-5 pb-3.5 text-sm leading-relaxed text-[var(--jp-ink)]">{WAITING_TEXT}</p>
                          )}
                        </div>
                      );
                    }
                    if (l.status === "Locked") return <Link key={l.id} href={ENROLL_URL} className="block">{itemRow}</Link>;

                    return (
                      <a
                        key={l.id}
                        href={`/student/courses/${courseId}/lessons/${l.id}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                            return;
                          }
                          e.preventDefault();
                          onSelectLesson(l.id);
                        }}
                        className="block"
                      >
                        {itemRow}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Wrapper>
  );
});
