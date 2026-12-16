"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Play,
  PlayCircle,
  CheckCircle2,
  Clock,
  Lock,
  BookOpen,
  Music,
  FileText,
  Download,
  ArrowRight,
} from "lucide-react";
import {
  StudentShell,
  type NotificationItem,
  type ThemePreference,
} from "@/components/student/StudentShell";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalLinkButton,
  PortalProgress,
  PortalSectionHeader,
  PortalSurface,
} from "@/components/student/PortalUI";
import { INSTRUCTORS } from "@/data/courseData";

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

export function CourseDashboardClient({ initialData }: { initialData: DashboardData }) {
  const [data] = useState<DashboardData>(initialData);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const targetLessonId = initialData.summary.continueLessonId;
    const targetMod = initialData.modules.find((m) =>
      m.lessons.some((l) => l.id === targetLessonId),
    );
    return { [targetMod?.id || "module-1"]: true };
  });
  const [lessonFilter, setLessonFilter] = useState<"all" | "remaining" | "completed">("all");
  const [downloadNotice, setDownloadNotice] = useState("");

  const allExpanded = data.modules.every((m) => expandedModules[m.id]);

  const toggleAllModules = () => {
    const nextState = !allExpanded;
    const map: Record<string, boolean> = {};
    data.modules.forEach((m) => {
      map[m.id] = nextState;
    });
    setExpandedModules(map);
  };

  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const downloadResource = async (
    scope: "module" | "lesson",
    resourceId: string,
    moduleId?: string,
  ) => {
    setDownloadNotice("");
    const res = await fetch("/api/student/resources/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope,
        resourceId,
        courseId: data.course.id,
        moduleId,
        disposition: "download",
      }),
    });
    const payload = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !payload.url) {
      setDownloadNotice(payload.error || "Unable to prepare download link.");
      return;
    }
    window.open(payload.url, "_blank", "noopener,noreferrer");
  };

  const formatDuration = (secs: number) => {
    if (!secs) return "";
    return `${Math.max(1, Math.round(secs / 60))} min`;
  };

  const formatAccessedDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? ""
      : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  };

  const continueLessonMeta = data.summary.continueLessonId
    ? data.modules
        .flatMap((m) => m.lessons.map((l) => ({ ...l, moduleNumber: m.module_number })))
        .find((l) => l.id === data.summary.continueLessonId)
    : null;

  return (
    <StudentShell
      studentName={data.profile.fullName || "Student"}
      avatarUrl={data.profile.avatarUrl}
      mode={data.mode}
      notifications={data.notifications}
      initialTheme={data.settings.theme || "light"}
      pageContext="Course Home"
    >
      <div className="space-y-8 sm:space-y-12">
        {!data.dbMigrated && (
          <PortalBanner tone="warning">
            Run <code>supabase_student_platform.sql</code> in Supabase SQL Editor to persist progress &amp; quiz attempts to your database.
          </PortalBanner>
        )}

        {downloadNotice && <PortalBanner tone="warning">{downloadNotice}</PortalBanner>}

        {/* Editorial Course Hero — Answer "What am I learning? Where did I stop? What's next?" immediately */}
        <PortalSurface as="section" aria-label="Course overview" className="overflow-hidden">
          <div className="relative aspect-[16/10] max-h-56 w-full overflow-hidden bg-[var(--jp-sidebar)] sm:aspect-video sm:max-h-none">
            <Image
              src="/course_images/108-harmonium-course-poster.jpg"
              alt="Sound of Devotion course artwork featuring JustPrem teachers in a mountain setting"
              fill
              priority
              sizes="(max-width: 72rem) 100vw, 72rem"
              className="object-cover object-center"
            />
          </div>

          <div className="space-y-5 p-4 sm:space-y-7 sm:p-8 lg:p-9">
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.72fr)] lg:items-start lg:gap-12">
              <div className="min-w-0">
                <p className="jp-page-eyebrow mb-2 sm:mb-3">Sound of Devotion · Learning Home</p>
                <div className="flex flex-wrap items-center gap-2">
                  <PortalBadge variant={data.enrolled ? "forest" : "copper"}>
                    {data.enrolled ? "Enrolled · Lifetime Access" : "Preview Access"}
                  </PortalBadge>
                  <span className="jp-notation text-xs text-[var(--jp-muted)]">
                    {data.summary.totalModules} Modules · {data.summary.totalLessons} Lessons
                  </span>
                </div>

                <h2 className="mt-3 font-serif text-[clamp(1.55rem,3.6vw,2.65rem)] leading-[1.1] tracking-[-0.015em] text-[var(--jp-ink)] sm:mt-4">
                  {data.course.title}
                </h2>
                <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[var(--jp-muted)] sm:mt-3 sm:text-base">
                  Begin with the harmonium keys and simple notes, then learn to accompany devotional songs. No previous musical experience is needed.
                </p>

                {data.enrolled && data.summary.continueLessonTitle && (
                  <div className="mt-4 border-l-2 border-[var(--jp-copper)] pl-3.5 sm:mt-6 sm:pl-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-copper-ink)]">
                      Next Recommended Lesson
                    </p>
                    <p className="mt-0.5 font-serif text-base text-[var(--jp-ink)] sm:mt-1 sm:text-lg">
                      {continueLessonMeta &&
                      !data.summary.continueLessonTitle.startsWith(
                        continueLessonMeta.lesson_number,
                      ) ? (
                        <span className="jp-notation mr-2 text-sm text-[var(--jp-muted)]">
                          {continueLessonMeta.lesson_number}
                        </span>
                      ) : null}
                      {data.summary.continueLessonTitle}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-4 lg:pt-1">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--jp-ink)]">
                      {data.summary.completedLessons} of {data.summary.totalLessons} lessons completed
                    </span>
                    <span className="jp-notation font-semibold text-[var(--jp-accent)]">
                      {data.summary.progressPercent}%
                    </span>
                  </div>
                  <PortalProgress value={data.summary.progressPercent} label="Course completion" />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[var(--jp-border)] pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:pt-5">
              {data.enrolled && data.summary.continueLessonId ? (
                <PortalLinkButton
                  href={`/student/courses/${data.course.id}/lessons/${data.summary.continueLessonId}`}
                  variant="primary"
                  className="w-full sm:w-auto"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {data.summary.completedLessons === 0 ? "Start Course" : "Continue Learning"}
                </PortalLinkButton>
              ) : data.enrolled ? (
                <a href="#course-curriculum" className="jp-button jp-button--primary w-full sm:w-auto">
                  <BookOpen className="h-4 w-4" />
                  Review Curriculum
                </a>
              ) : (
                <PortalLinkButton href="/sound-of-devotion/recorded-foundation" variant="primary" className="w-full sm:w-auto">
                  Enroll in Course
                </PortalLinkButton>
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
                <PortalLinkButton href="/student/kirtan-guide" variant="secondary" className="w-full sm:w-auto">
                  <Music className="h-4 w-4 shrink-0 text-[var(--jp-copper-ink)]" />
                  Kirtan Guide
                </PortalLinkButton>

                <PortalLinkButton href="/student/resources" variant="secondary" className="w-full sm:w-auto">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                  PDFs &amp; Guides
                </PortalLinkButton>
              </div>
            </div>
          </div>
        </PortalSurface>

        {/* Recent Activity — Quiet single surface with hairline columns, zero extra nested boxes */}
        {data.recentLessons.length > 0 && (
          <section aria-labelledby="recent-learning-heading" className="space-y-4">
            <PortalSectionHeader
              headingId="recent-learning-heading"
              eyebrow="Where You Left Off"
              title="Recent lessons"
              actions={
                <Link
                  href="/student/progress"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--jp-accent)] hover:underline"
                >
                  View full progress <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <PortalSurface className="divide-y divide-[var(--jp-border)] md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
              {data.recentLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/student/courses/${data.course.id}/lessons/${lesson.id}`}
                  className="group flex items-center justify-between gap-4 p-5 transition-colors hover:bg-[var(--jp-surface-soft)]/60"
                >
                  <div className="min-w-0">
                    <p className="jp-notation text-xs text-[var(--jp-copper-ink)]">
                      {lesson.moduleNumber ? `Module ${lesson.moduleNumber} · ` : ""}
                      Lesson {lesson.lessonNumber}
                    </p>
                    <p className="mt-1 truncate font-serif text-lg text-[var(--jp-ink)] group-hover:text-[var(--jp-accent)]">
                      {lesson.title}
                    </p>
                    <p className="mt-1 text-xs text-[var(--jp-muted)]">
                      {lesson.status === "completed" ? "Completed" : "In progress"}
                      {formatAccessedDate(lesson.lastAccessedAt)
                        ? ` · Visited ${formatAccessedDate(lesson.lastAccessedAt)}`
                        : ""}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--jp-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--jp-accent)]" />
                </Link>
              ))}
            </PortalSurface>
          </section>
        )}

        {/* Complete 5-Module Course Curriculum */}
        <section id="course-curriculum" className="scroll-mt-24 space-y-5">
          <PortalSectionHeader
            eyebrow="Five Chapters · Self-Paced"
            title="Course curriculum"
            description="Expand any chapter to explore its purpose, downloadable workbooks, and individual lessons."
            actions={
              <div className="flex w-full flex-wrap items-center justify-between gap-2.5 sm:w-auto">
                <div
                  role="group"
                  aria-label="Filter lessons"
                  className="inline-flex rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-1 text-xs"
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "remaining", label: "Remaining" },
                      { id: "completed", label: "Completed" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLessonFilter(f.id)}
                      aria-pressed={lessonFilter === f.id}
                      className={`min-h-9 rounded-md px-2.5 py-1.5 font-semibold transition sm:px-3 ${
                        lessonFilter === f.id
                          ? "bg-[var(--jp-accent)] text-white"
                          : "text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <PortalButton variant="secondary" size="sm" onClick={toggleAllModules}>
                  {allExpanded ? "Collapse all" : "Expand all"}
                </PortalButton>
              </div>
            }
          />

          <PortalSurface className="divide-y divide-[var(--jp-border)] overflow-hidden">
            {data.modules.map((mod) => {
              const isOpen = Boolean(expandedModules[mod.id]);
              const visibleLessons = mod.lessons.filter((l) => {
                if (lessonFilter === "completed") return l.status === "Completed";
                if (lessonFilter === "remaining") return l.status !== "Completed";
                return true;
              });
              const modPercent =
                mod.totalLessons > 0
                  ? Math.round((mod.completedLessons / mod.totalLessons) * 100)
                  : 0;

              return (
                <div key={mod.id} id={`course-module-${mod.id}`} className="scroll-mt-24">
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-[var(--jp-surface-soft)]/50 sm:items-center sm:gap-4 sm:px-7 sm:py-5"
                  >
                    <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                      <span className="mt-1 shrink-0 text-[var(--jp-muted)] sm:mt-1.5">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="jp-notation text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-copper-ink)]">
                            Module {mod.module_number}
                          </span>
                          <span className="text-xs text-[var(--jp-muted)]">
                            {mod.completedLessons}/{mod.totalLessons} lessons
                          </span>
                          <span className="jp-notation rounded-full bg-[var(--jp-surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jp-muted)] sm:hidden">
                            {modPercent}%
                          </span>
                          {mod.status === "Completed" && (
                            <PortalBadge variant="sage">
                              <CheckCircle2 className="h-3 w-3 text-[var(--jp-accent)]" />
                              Complete
                            </PortalBadge>
                          )}
                        </div>
                        <h3 className="mt-1 font-serif text-lg text-[var(--jp-ink)] sm:text-2xl">
                          {mod.title}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--jp-muted)]">{mod.subtitle}</p>
                      </div>
                    </div>

                    <div className="hidden w-28 shrink-0 flex-col items-end gap-1.5 sm:flex">
                      <span className="jp-notation text-xs font-medium text-[var(--jp-muted)]">
                        {modPercent}%
                      </span>
                      <div className="w-full">
                        <PortalProgress value={modPercent} label={`Module ${mod.module_number} completion`} />
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--jp-border)] bg-[var(--jp-bg)]/55">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--jp-border)] px-5 py-4 sm:px-7">
                        <p className="max-w-2xl text-sm leading-relaxed text-[var(--jp-muted)]">
                          {mod.purpose}
                        </p>
                        {mod.resources.length > 0 && (
                          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                            {mod.resources.map((resFile) => (
                              <PortalButton
                                key={resFile.id}
                                variant="secondary"
                                size="sm"
                                className="w-full justify-start text-left sm:w-auto"
                                title={resFile.description || resFile.file_name}
                                onClick={() => void downloadResource("module", resFile.id, mod.id)}
                              >
                                <Download className="h-3.5 w-3.5 shrink-0 text-[var(--jp-copper-ink)]" />
                                <span className="min-w-0 truncate">{resFile.title}</span>
                              </PortalButton>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="divide-y divide-[var(--jp-border)]">
                        {visibleLessons.length === 0 ? (
                          <p className="px-7 py-5 text-sm text-[var(--jp-muted)]">
                            No lessons match the current filter in this chapter.
                          </p>
                        ) : (
                          visibleLessons.map((lesson) => {
                            const isCurrent = lesson.id === data.summary.continueLessonId;
                            const isLocked = lesson.status === "Locked";
                            const isCompleted = lesson.status === "Completed";

                            const StatusIcon = isLocked
                              ? Lock
                              : isCompleted
                                ? CheckCircle2
                                : lesson.lesson_type === "theory"
                                  ? BookOpen
                                  : lesson.lesson_type === "kirtan"
                                    ? Music
                                    : PlayCircle;

                            const rowContent = (
                              <div
                                className={`flex flex-col gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7 ${
                                  isCurrent
                                    ? "bg-[var(--jp-sage)]/55"
                                    : !isLocked
                                      ? "hover:bg-[var(--jp-surface)]"
                                      : "opacity-60"
                                }`}
                              >
                                <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                                  <StatusIcon
                                    className={`mt-1 h-[18px] w-[18px] shrink-0 ${
                                      isCompleted
                                        ? "text-[var(--jp-accent)]"
                                        : isCurrent
                                          ? "text-[var(--jp-copper-ink)]"
                                          : "text-[var(--jp-muted)]"
                                    }`}
                                    strokeWidth={1.75}
                                  />

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="jp-notation text-xs font-semibold text-[var(--jp-copper-ink)]">
                                        {lesson.lesson_number}
                                      </span>
                                      <span className="text-[15px] font-semibold text-[var(--jp-ink)]">
                                        {lesson.title}
                                      </span>
                                      {isCurrent && (
                                        <PortalBadge variant="copper">Up next</PortalBadge>
                                      )}
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-sm text-[var(--jp-muted)]">
                                      {lesson.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center justify-between gap-3 pl-7 text-xs text-[var(--jp-muted)] sm:justify-end sm:pl-0">
                                  <div className="flex items-center gap-2.5">
                                    {lesson.resourceCount > 0 && (
                                      <span
                                        title={`${lesson.resourceCount} downloadable PDF`}
                                        className="inline-flex items-center gap-1 rounded-md bg-[var(--jp-surface-soft)] px-2 py-1 text-xs"
                                      >
                                        <FileText className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                                        PDF
                                      </span>
                                    )}
                                    {lesson.duration_seconds > 0 && (
                                      <span className="jp-notation inline-flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5" />
                                        {formatDuration(lesson.duration_seconds)}
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    className={`inline-flex min-h-9 items-center rounded-md px-3 py-1.5 text-xs font-semibold ${
                                      isCurrent
                                        ? "bg-[var(--jp-accent)] text-white"
                                        : "border border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)]"
                                    }`}
                                  >
                                    {isLocked
                                      ? "Locked"
                                      : isCompleted
                                        ? "Review"
                                        : lesson.status === "In Progress"
                                          ? "Resume"
                                          : "Start"}
                                  </span>
                                </div>
                              </div>
                            );

                            if (isLocked) return <div key={lesson.id}>{rowContent}</div>;

                            return (
                              <Link
                                key={lesson.id}
                                href={`/student/courses/${data.course.id}/lessons/${lesson.id}`}
                                className="block"
                              >
                                {rowContent}
                              </Link>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </PortalSurface>
        </section>

        {/* Authentic Teachers & Devotional Philosophy — Editorial storytelling without box clutter */}
        <section aria-labelledby="teachers-heading" className="border-t border-[var(--jp-border)] pt-10">
          <PortalSectionHeader
            headingId="teachers-heading"
            eyebrow="Your Guides"
            title="The heart behind JustPrem"
            description="Authentic teachers rooted in Indian classical vocal craft, kirtan tradition, and contemplative devotion."
          />

          <div className="mt-7 grid gap-8 md:grid-cols-2">
            {INSTRUCTORS.map((teacher) => (
              <article key={teacher.name} className="flex flex-col">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[var(--jp-surface-soft)]">
                  <Image
                    src={teacher.image}
                    alt={`${teacher.name} — ${teacher.role}`}
                    fill
                    sizes="(max-width: 767px) 100vw, 50vw"
                    className="object-cover object-top"
                  />
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-copper-ink)]">
                  {teacher.role}
                </p>
                <h3 className="mt-1 font-serif text-xl text-[var(--jp-ink)]">{teacher.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                  {teacher.bio}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </StudentShell>
  );
}
