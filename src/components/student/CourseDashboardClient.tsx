"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Download, Lock, Play } from "lucide-react";
import {
  StudentShell,
  type NotificationItem,
  type ThemePreference,
} from "@/components/student/StudentShell";
import { SaveLessonButton } from "@/components/student/SaveLessonButton";
import { openSavedLessons } from "@/lib/student/savedLessons";
import { COURSE_META, COURSE_MODULES } from "@/data/courseData";

export type DashboardData = {
  mode: "local_preview" | "authenticated";
  dbMigrated: boolean;
  profile: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  };
  enrolled: boolean;
  course: {
    id: string;
    title: string;
    subtitle: string;
    thumbnail_url: string;
    total_modules: number;
    total_lessons: number;
  };
  summary: {
    totalModules: number;
    totalLessons: number;
    completedLessons: number;
    inProgressLessons: number;
    progressPercent: number;
    continueLessonId: string | null;
    continueLessonTitle: string | null;
  };
  recentLessons: Array<{
    id: string;
    title: string;
    lessonNumber: string;
    moduleNumber: string | null;
    status: "not_started" | "in_progress" | "completed";
    lastAccessedAt: string;
  }>;
  modules: Array<{
    id: string;
    module_number: string;
    title: string;
    subtitle: string;
    purpose: string;
    key_principles: string[];
    totalLessons: number;
    completedLessons: number;
    status: "Completed" | "In Progress" | "Not Started";
    resources: Array<{
      id: string;
      title: string;
      description?: string | null;
      file_name: string;
      file_size_bytes: number;
    }>;
    lessons: Array<{
      id: string;
      lesson_number: string;
      title: string;
      description: string;
      lesson_type: string;
      duration_seconds: number;
      status: "Completed" | "In Progress" | "Not Started" | "Locked";
      resourceCount: number;
    }>;
  }>;
  notifications: NotificationItem[];
  settings: { theme: ThemePreference };
};

const ENROLL_URL = "/sound-of-devotion/recorded-foundation?enroll=1";

/** The database keeps module names in capitals; the course page has them in normal writing. */
const moduleTitle = (mod: DashboardData["modules"][number]) =>
  COURSE_MODULES[Number(mod.module_number) - 1]?.title ?? mod.title;

/** The whole course on one screen: what is next, the five modules, and the chosen module's lessons. */
export function CourseDashboardClient({ initialData: data }: { initialData: DashboardData }) {
  const nextId = data.summary.continueLessonId;
  const asked = Number(useSearchParams().get("module"));
  const [moduleId, setModuleId] = useState(
    () => (data.modules.find((mod) => Number(mod.module_number) === asked) ?? data.modules.find((mod) => mod.lessons.some((lesson) => lesson.id === nextId)) ?? data.modules[0])?.id,
  );
  const [downloadNotice, setDownloadNotice] = useState("");
  const current = data.modules.find((mod) => mod.id === moduleId) ?? data.modules[0];
  const lessonHref = (id: string) => `/student/courses/${data.course.id}/lessons/${id}`;

  useEffect(() => {
    void openSavedLessons(data.profile.id, data.enrolled);
  }, [data.profile.id, data.enrolled]);

  const downloadPdf = async (resourceId: string, fromModuleId: string) => {
    setDownloadNotice("");
    try {
      const res = await fetch("/api/student/resources/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: "module",
          resourceId,
          courseId: data.course.id,
          moduleId: fromModuleId,
          disposition: "download",
        }),
      });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) throw new Error(payload.error);
      // The link downloads a file, so the page stays open (a new window would be blocked here).
      window.location.assign(payload.url);
    } catch (error) {
      setDownloadNotice((error instanceof Error && error.message) || "The PDF could not be opened. Please try again.");
    }
  };

  return (
    <StudentShell
      studentName={data.profile.fullName || "Student"}
      avatarUrl={data.profile.avatarUrl}
      mode={data.mode}
      notifications={data.notifications}
      initialTheme={data.settings.theme || "light"}
      pageContext="My course"
    >
      <div className="flex h-full min-h-[34rem] flex-col gap-4 lg:gap-5">
        <section
          aria-label="Continue"
          className="flex shrink-0 flex-col overflow-hidden bg-gradient-to-br from-[#31594D] via-[#2A493F] to-[#1C2F29] text-[#F7F5EF] lg:flex-row-reverse"
        >
          <Link
            href={nextId ? lessonHref(nextId) : ENROLL_URL}
            prefetch={false}
            tabIndex={-1}
            aria-hidden="true"
            className="group relative block h-[22dvh] shrink-0 overflow-hidden lg:aspect-video lg:h-[clamp(14rem,36dvh,24rem)]"
          >
            <Image
              src="/course_images/108-harmonium-course-poster.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 683px, 100vw"
              className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <span className="jp-player-play absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 lg:h-[4.5rem] lg:w-[4.5rem]">
              <Play className="ml-1 h-6 w-6 fill-current" />
            </span>
          </Link>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 p-4 sm:p-6 lg:p-9">
            <div>
              <p className="text-base text-[#EFC9A4]">
                {!data.enrolled ? "Lesson one is free" : nextId ? "Up next" : "Course complete"}
              </p>
              <h1 className="mt-1 font-serif text-2xl leading-tight lg:text-[2.1rem]">
                {data.enrolled ? data.summary.continueLessonTitle ?? data.course.title : data.course.title}
              </h1>
            </div>
            {data.enrolled ? (
              <div className="flex max-w-md items-center gap-4">
                <div
                  role="progressbar"
                  aria-label="Course progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={data.summary.progressPercent}
                  className="h-1.5 flex-1 rounded-full bg-white/20"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F0B27F] to-[#D6864D]"
                    style={{ width: `${data.summary.progressPercent}%` }}
                  />
                </div>
                <p className="shrink-0 text-sm text-white/85">
                  {data.summary.completedLessons} of {data.summary.totalLessons} lessons
                </p>
              </div>
            ) : (
              <p className="text-base text-white/85">
                All {data.summary.totalLessons} lessons for {COURSE_META.priceDisplay}, paid once.
              </p>
            )}
            {(!data.enrolled || nextId) && (
              <Link
                href={data.enrolled && nextId ? lessonHref(nextId) : ENROLL_URL}
                className="inline-flex min-h-11 items-center justify-center gap-2 self-start bg-[#F0B27F] px-6 text-base font-medium text-[#1C2F29] transition-colors hover:bg-[#F7F5EF]"
              >
                {data.enrolled && <Play aria-hidden="true" className="h-4 w-4 fill-current" />}
                {!data.enrolled
                  ? "Get the course"
                  : data.summary.completedLessons + data.summary.inProgressLessons === 0
                    ? "Start course"
                    : "Continue"}
              </Link>
            )}
          </div>
        </section>

        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-3 lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-10">
          <nav aria-label="Modules" className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-y-auto">
            {data.modules.map((mod) => {
              const active = mod.id === current?.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setModuleId(mod.id)}
                  aria-pressed={active}
                  aria-label={`Module ${Number(mod.module_number)}, ${moduleTitle(mod)}`}
                  className={`flex min-h-11 min-w-11 flex-1 shrink-0 cursor-pointer items-center justify-center gap-4 border-b-2 px-3 text-left transition-colors lg:flex-none lg:justify-start lg:border-b-0 lg:border-l-2 lg:py-2.5 ${
                    active
                      ? "border-[var(--jp-copper)] bg-[var(--jp-surface)] text-[var(--jp-ink)]"
                      : "border-transparent text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
                  }`}
                >
                  <span className="font-serif text-xl text-[var(--jp-copper-ink)]">{Number(mod.module_number)}</span>
                  <span className="hidden min-w-0 lg:block">
                    <span className="block text-base leading-snug">{moduleTitle(mod)}</span>
                    <span className="block text-sm text-[var(--jp-muted)]">
                      {data.enrolled ? `${mod.completedLessons} of ${mod.totalLessons} done` : `${mod.totalLessons} lessons`}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {current && (
            <section id="course-curriculum" aria-label={moduleTitle(current)} className="flex min-h-0 flex-col">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-2">
                <h2 className="font-serif text-xl text-[var(--jp-ink)] lg:text-2xl">{moduleTitle(current)}</h2>
                {current.resources.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => void downloadPdf(file.id, current.id)}
                    title={file.title}
                    className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 text-sm text-[var(--jp-ink)] underline underline-offset-4 hover:text-[var(--jp-copper-ink)]"
                  >
                    <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{file.title}</span>
                  </button>
                ))}
              </div>
              {downloadNotice && (
                <p role="alert" className="shrink-0 pb-2 text-sm text-[var(--jp-copper-ink)]">{downloadNotice}</p>
              )}
              <ul className="min-h-0 flex-1 divide-y divide-[var(--jp-border)] overflow-y-auto border-t border-[var(--jp-border)]">
                {current.lessons.map((lesson) => {
                  const locked = lesson.status === "Locked";
                  const Icon = locked ? Lock : lesson.status === "Completed" ? CheckCircle2 : Play;
                  return (
                    <li key={lesson.id} className="flex items-center transition-colors hover:bg-[var(--jp-surface)]">
                      <Link
                        href={locked ? ENROLL_URL : lessonHref(lesson.id)}
                        prefetch={false}
                        className={`flex min-h-11 min-w-0 flex-1 items-center gap-4 px-2 py-2 ${
                          locked ? "text-[var(--jp-muted)]" : "text-[var(--jp-ink)]"
                        }`}
                      >
                        <Icon
                          aria-hidden="true"
                          strokeWidth={1.75}
                          className={`h-4 w-4 shrink-0 ${locked ? "" : "text-[var(--jp-copper-ink)]"}`}
                        />
                        <span className="min-w-0 flex-1 text-base leading-snug">
                          {lesson.title}
                          <span className="sr-only">, {lesson.status}</span>
                        </span>
                        {lesson.id === nextId && data.enrolled && (
                          <span className="shrink-0 text-sm text-[var(--jp-copper-ink)]">Up next</span>
                        )}
                        {lesson.duration_seconds > 0 && (
                          <span className="shrink-0 text-sm tabular-nums text-[var(--jp-muted)]">
                            {Math.max(1, Math.round(lesson.duration_seconds / 60))} min
                          </span>
                        )}
                      </Link>
                      {data.enrolled && <SaveLessonButton compact lessonId={lesson.id} title={lesson.title} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </StudentShell>
  );
}
