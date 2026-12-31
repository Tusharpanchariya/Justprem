"use client";

import { Level2Invitation } from "@/components/student/Level2Invitation";
import { LiveLessonsCard } from "@/components/course/LiveLessons";
import { EssentialMantras } from "@/components/student/EssentialMantras";
import { PdfDialog } from "@/components/student/PdfDialog";
import { findLevel1Pdf, useLevel1Pdfs } from "@/hooks/useLevel1Pdfs";
import { ESSENTIAL_MANTRAS, MODULE_PDF_KEYS } from "@/lib/student/level1Pdfs";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, Check, ChevronLeft, ChevronRight, Download, FileText, Lock, Play } from "lucide-react";
import {
  StudentShell,
  type NotificationItem,
  type ThemePreference,
} from "@/components/student/StudentShell";
import { LessonThumb } from "@/components/learning/LessonThumb";
import { SaveLessonButton } from "@/components/student/SaveLessonButton";
import { CourseOfferNote, CoursePrice } from "@/components/course/CoursePrice";
import { moduleTitle } from "@/data/courseData";
import { COURSES, ENROLL_URL, hasIncludedLessons, LEVEL_1_ID, LEVEL_2_ID, level2IsLive, level2OpensText, opensCourse } from "@/lib/coursePricing";
import { useLivePrices } from "@/hooks/useLivePrices";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { WAITING_TEXT } from "@/lib/student/lessonOrder";

/** The tab of the mantra book, right after the kirtans. */
const MANTRAS_TAB = "essential-mantras";
const KIRTANS_MODULE = "module-5";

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
  enrolledCourseIds: string[];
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
    quizzes: Array<{ id: string; title: string; description: string; questionCount: number }>;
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
      status: "Completed" | "In Progress" | "Not Started" | "Waiting" | "Locked";
      resourceCount: number;
    }>;
  }>;
  notifications: NotificationItem[];
  settings: { theme: ThemePreference };
};

/** Level 2 has no lessons on the site yet; this shows the student that the place is theirs. */
function Level2Strip({ withLessons }: { withLessons: boolean }) {
  const course = COURSES[LEVEL_2_ID];
  const { now } = useLivePrices();
  return (
    <section aria-label={course.name} className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-l-[3px] border-[var(--jp-copper)] bg-[var(--jp-surface)] px-5 py-3">
      <h2 className="font-serif text-xl text-[var(--jp-ink)]">{course.level} · {course.name}</h2>
      <p className="text-sm text-[var(--jp-muted)]">{/* One piece of text, because the translations know the whole sentence. */}
        {["Your place is saved.", level2IsLive(now) ? "" : level2OpensText(withLessons ? [LEVEL_2_ID] : []), withLessons && !LIVE_LESSONS_ENABLED ? "Your lessons will appear here, and we will write to you about your four private lessons." : "Your lessons will appear here."].filter(Boolean).join(" ")}
      </p>
    </section>
  );
}

/** The whole course on one screen: what is next, the five modules, and the chosen module's lessons. */
export function CourseDashboardClient({ initialData: data }: { initialData: DashboardData }) {
  const nextId = data.summary.continueLessonId;
  const asked = Number(useSearchParams().get("module"));
  const [moduleId, setModuleId] = useState(
    () => (data.modules.find((mod) => Number(mod.module_number) === asked) ?? data.modules.find((mod) => mod.lessons.some((lesson) => lesson.id === nextId)) ?? data.modules[0])?.id,
  );
  const row = useRef<HTMLUListElement>(null);
  const [downloadNotice, setDownloadNotice] = useState("");
  const [askedId, setAskedId] = useState<string | null>(null);
  const current = data.modules.find((mod) => mod.id === moduleId) ?? data.modules[0];
  const lessonHref = (id: string) => `/student/courses/${data.course.id}/lessons/${id}`;

  const hasLevel2 = opensCourse(data.enrolledCourseIds, LEVEL_2_ID);
  const withLessons = hasIncludedLessons(data.enrolledCourseIds);
  const { available: pdfs, languages: pdfLanguages } = useLevel1Pdfs();
  const modulePdf = findLevel1Pdf(MODULE_PDF_KEYS[current?.id ?? ""] ?? "");
  const [pdfOpen, setPdfOpen] = useState(false);
  const [mantrasOpen, setMantrasOpen] = useState(false);
  const hasMantras = data.enrolled && pdfs.has(ESSENTIAL_MANTRAS.key);
  const showMantras = hasMantras && moduleId === MANTRAS_TAB;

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
      {/* A student who only has Level 2 sees only Level 2. */}
      {hasLevel2 && !data.enrolled ? <div className="grid gap-5"><Level2Strip withLessons={withLessons} />{LIVE_LESSONS_ENABLED && <LiveLessonsCard included={withLessons} />}</div> : (
      <div className="flex h-full min-h-[34rem] flex-col gap-4 lg:gap-5">
        {hasLevel2 && <Level2Strip withLessons={withLessons} />}
        <section
          aria-label="Continue"
          className="flex shrink-0 flex-col overflow-hidden bg-gradient-to-br from-[#1b4648] via-[#133437] to-[#0a2022] text-[#F7F5EF] lg:flex-row-reverse"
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
              <div className="text-base text-white/85">
                All {data.summary.totalLessons} lessons for <CoursePrice courseId={LEVEL_1_ID} className="font-medium text-white" />, paid once.
                <CourseOfferNote courseId={LEVEL_1_ID} className="mt-1 text-sm text-[#EFC9A4]" />
              </div>
            )}
            {(!data.enrolled || nextId) && (
              <Link
                href={data.enrolled && nextId ? lessonHref(nextId) : ENROLL_URL}
                className="inline-flex min-h-11 items-center justify-center gap-2 self-start bg-[#F0B27F] px-6 text-base font-medium text-[#0a2022] transition-colors hover:bg-[#F7F5EF]"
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

        <nav aria-label="Modules" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[var(--jp-border)]">
          {data.modules.map((mod) => {
            const active = !showMantras && mod.id === current?.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setModuleId(mod.id);
                  row.current?.scrollTo({ left: 0 });
                }}
                aria-pressed={active}
                aria-label={`Module ${Number(mod.module_number)}, ${moduleTitle(mod)}`}
                className={`-mb-px flex min-h-11 min-w-11 flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 border-b-[3px] px-2 text-base transition-colors lg:flex-none ${
                  active
                    ? "border-[var(--jp-copper)] text-[var(--jp-ink)]"
                    : "border-transparent text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
                }`}
              >
                <span className="font-serif text-xl text-[var(--jp-copper-ink)]">{Number(mod.module_number)}</span>
                <span className="hidden whitespace-nowrap lg:block">{moduleTitle(mod)}</span>
              </button>
            );
          })}
          {hasMantras && (
            <button
              type="button"
              onClick={() => setModuleId(MANTRAS_TAB)}
              aria-pressed={showMantras}
              aria-label="Essential Mantras"
              className={`-mb-px flex min-h-11 min-w-11 flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 border-b-[3px] px-2 text-base transition-colors lg:flex-none ${
                showMantras
                  ? "border-[var(--jp-copper)] text-[var(--jp-ink)]"
                  : "border-transparent text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
              }`}
            >
              <BookOpen aria-hidden="true" className="h-5 w-5 text-[var(--jp-copper-ink)]" />
              <span className="hidden whitespace-nowrap lg:block">Essential Mantras</span>
            </button>
          )}
        </nav>

        {showMantras && (
          <section aria-label="Essential Mantras" className="min-w-0">
            <EssentialMantras onOpen={() => setMantrasOpen(true)} />
          </section>
        )}

        {current && !showMantras && (
          <section id="course-curriculum" aria-label={moduleTitle(current)} className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pb-2">
              <h2 className="font-serif text-xl text-[var(--jp-ink)] lg:hidden">{moduleTitle(current)}</h2>
              <p className="text-sm text-[var(--jp-muted)]">
                {data.enrolled ? `${current.completedLessons} of ${current.totalLessons} done` : `${current.totalLessons} lessons`}
              </p>
              {data.enrolled && modulePdf && pdfs.has(modulePdf.key) && (
                <button
                  type="button"
                  onClick={() => setPdfOpen(true)}
                  className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 text-sm text-[var(--jp-ink)] underline underline-offset-4 hover:text-[var(--jp-copper-ink)]"
                >
                  <FileText aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span className="truncate">{modulePdf.title}</span>
                </button>
              )}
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
              <span className="ml-auto hidden gap-1 lg:flex">
                {([[-1, "Earlier lessons", ChevronLeft], [1, "More lessons", ChevronRight]] as const).map(([way, label, Icon]) => (
                  <button
                    key={label}
                    type="button"
                    aria-label={label}
                    onClick={() => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" })}
                    className="inline-flex h-11 w-11 cursor-pointer items-center justify-center text-[var(--jp-ink)] transition-colors hover:text-[var(--jp-copper-ink)]"
                  >
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </button>
                ))}
              </span>
            </div>
            {downloadNotice && (
              <p role="alert" className="pb-2 text-sm text-[var(--jp-copper-ink)]">{downloadNotice}</p>
            )}
            <ul ref={row} className="grid [scrollbar-width:none] gap-x-4 gap-y-6 sm:grid-cols-2 lg:flex lg:overflow-x-auto lg:pb-3">
              {current.lessons.map((lesson) => {
                const waiting = lesson.status === "Waiting";
                const locked = waiting || lesson.status === "Locked";
                const href = lesson.status === "Locked" ? ENROLL_URL : lessonHref(lesson.id);
                // A waiting lesson answers with a kind word instead of opening.
                const explain = waiting
                  ? (event: React.MouseEvent) => {
                      event.preventDefault();
                      setAskedId(lesson.id);
                    }
                  : undefined;
                const done = lesson.status === "Completed";
                const Icon = locked ? Lock : Play;
                return (
                  <li key={lesson.id} className="min-w-0 lg:w-[15.5rem] lg:shrink-0">
                    <Link
                      href={href}
                      onClick={explain}
                      prefetch={false}
                      aria-label={`${lesson.lesson_number} ${lesson.title}, ${waiting ? "not open yet" : lesson.status}`}
                      className="group block text-[var(--jp-ink)]"
                    >
                      <span className="relative block aspect-video overflow-hidden bg-[#0a2022]">
                        <LessonThumb
                          lessonId={lesson.id}
                          sizes="(min-width: 1024px) 248px, (min-width: 640px) 50vw, 100vw"
                          className={`transition-transform duration-500 group-hover:scale-105 ${locked ? "opacity-60" : ""}`}
                        />
                        <span className={`absolute inset-0 flex items-center justify-center bg-[#0a191a]/25 transition-opacity ${locked ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
                          <span className="jp-player-play flex h-12 w-12 items-center justify-center rounded-full">
                            <Icon aria-hidden="true" className={`h-5 w-5 ${locked ? "" : "ml-0.5 fill-current"}`} />
                          </span>
                        </span>
                        {done && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 bg-[#1b4648] px-2 py-0.5 text-sm text-white">
                            <Check aria-hidden="true" className="h-3.5 w-3.5" /> Done
                          </span>
                        )}
                        {lesson.id === nextId && data.enrolled && (
                          <span className="absolute left-2 top-2 bg-[#F0B27F] px-2 py-0.5 text-sm font-medium text-[#0a2022]">Up next</span>
                        )}
                        {lesson.duration_seconds > 0 && (
                          <span className="absolute bottom-2 right-2 bg-[#0a191a]/80 px-1.5 text-sm tabular-nums text-white">
                            {Math.floor(lesson.duration_seconds / 60)}:{String(lesson.duration_seconds % 60).padStart(2, "0")}
                          </span>
                        )}
                      </span>
                    </Link>
                    <div className="flex items-start pt-1">
                      <Link
                        href={href}
                        onClick={explain}
                        prefetch={false}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="min-w-0 flex-1 py-2 text-base leading-snug text-[var(--jp-ink)] hover:text-[var(--jp-copper-ink)]"
                      >
                        <span className="mr-2 font-serif text-[var(--jp-copper-ink)]">{lesson.lesson_number}</span>
                        {lesson.title}
                      </Link>
                      {data.enrolled && <SaveLessonButton compact lessonId={lesson.id} title={lesson.title} />}
                    </div>
                    {askedId === lesson.id && <p role="status" className="pb-1 text-sm leading-relaxed text-[var(--jp-muted)]">{WAITING_TEXT}</p>}
                  </li>
                );
              })}
            </ul>
            {hasMantras && current.id === KIRTANS_MODULE && <EssentialMantras onOpen={() => setMantrasOpen(true)} className="mt-6 lg:mt-3" />}
          </section>
        )}
        {LIVE_LESSONS_ENABLED && data.enrolled && <LiveLessonsCard included={withLessons} />}
        {data.enrolled && !hasLevel2 && <Level2Invitation className="mt-4 shrink-0" />}
        {pdfOpen && modulePdf && <PdfDialog pdf={modulePdf} languages={pdfLanguages[modulePdf.key]} onClose={() => setPdfOpen(false)} />}
        {mantrasOpen && <PdfDialog pdf={ESSENTIAL_MANTRAS} onClose={() => setMantrasOpen(false)} />}
      </div>
      )}
    </StudentShell>
  );
}
