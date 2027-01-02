"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Music,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Shield,
  Video,
} from "lucide-react";
import { StudentShell, type NotificationItem, type ThemePreference } from "@/components/student/StudentShell";
import { PdfPreviewModal, formatPdfBytes, type PdfPreviewTarget } from "@/components/student/PdfPreviewModal";
import { lessonThumb } from "@/components/learning/LessonThumb";
import { SaveLessonButton } from "@/components/student/SaveLessonButton";
import { VoiceOffer } from "@/components/course/VoiceOffer";
import { LessonVideo } from "@/components/course/LessonVideo";
import {Journey} from "./Journey";
import { Journal } from "./Journal";
import { useLevel1Pdfs } from "@/hooks/useLevel1Pdfs";
import { PRACTICE_STUDIO_ENABLED } from "@/lib/features";
import { QUIZ_WAITING_TEXT, WAITING_TEXT } from "@/lib/student/lessonOrder";
import { LessonQuiz } from "@/components/student/LessonQuiz";
import { pdfUrl, rememberedLanguage } from "@/components/student/PdfViewer";
import { preparePdf } from "@/lib/student/pdfjs";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LESSON_PDF_LINKS } from "@/lib/student/level1Pdfs";
import { ENROLL_URL, LEVEL_1_ID } from "@/lib/coursePricing";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLinkButton,
  PortalSurface,
  PortalTabs,
} from "@/components/student/PortalUI";
import {
  LessonCurriculum,
  type OutlineModuleItem,
} from "@/components/learning/LessonCurriculum";
import {
  useLessonNavigation,
  type SwitchLessonPayload,
} from "@/hooks/useLessonNavigation";
import { readVideo, useVideoProgress, type Saved } from "@/hooks/useVideoProgress";

const LessonPdfTab = dynamic(() => import("@/components/student/LessonPdfTab").then((m) => m.LessonPdfTab), { ssr: false });

const QuizRunner = dynamic(
  () => import("@/components/student/QuizRunner").then((m) => m.QuizRunner),
  {
    loading: () => (
      <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-xs text-[var(--jp-muted)]">
        Loading assessment...
      </div>
    ),
  },
);

export type LessonPlayerData = {
  mode: "local_preview" | "authenticated";
  profile: { fullName: string; avatarUrl: string | null };
  notifications: NotificationItem[];
  initialTheme: ThemePreference;
  course: { id: string; title: string };
  outline: OutlineModuleItem[];
  /** The spoken languages this student has bought. */
  voices: string[];
} & SwitchLessonPayload;

type BelowTab = "ask" | "notes" | "overview" | "lesson-pdf" | "curriculum" | "resources" | "quiz";

export function LessonPlayerClient({ initialData }: { initialData: LessonPlayerData }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [outline, setOutline] = useState<OutlineModuleItem[]>(initialData.outline);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => ({
    [initialData.module?.id || "module-1"]: true,
  }));
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [chosenTab, setChosenTab] = useState<BelowTab | null>(null);

  const [concurrentBlockedMsg, setConcurrentBlockedMsg] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState("");
  const [busyResourceKey, setBusyResourceKey] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    target: PdfPreviewTarget;
    scope: "lesson" | "module";
    resourceId: string;
  } | null>(null);

  const [justFinishedId, setJustFinishedId] = useState<string | null>(null);

  const [lessonLoves, setLessonLoves] = useState<number>();
  /** Quizzes answered on this page. The saved lesson pages do not know about them yet. */
  const [answeredQuizzes, setAnsweredQuizzes] = useState<ReadonlySet<string>>(new Set());
  const quizRef = useRef<HTMLDivElement | null>(null);

  /** The first part of a video that was jumped over, as the server knows it. */
  const [missing, setMissing] = useState<{ lessonId: string; from: number } | null>(null);
  /** The lesson whose video stands at its end, and whether that could be saved. */
  const [ended, setEnded] = useState<{ lessonId: string; saved: "busy" | "yes" | "no" } | null>(null);

  const openLessonAfter = useCallback((lessonId: string) => {
    setOutline((prev) => {
      const ids = prev.flatMap((mod) => mod.lessons.map((l) => l.id));
      const opened = ids[ids.indexOf(lessonId) + 1];
      return prev.map((mod) => ({
        ...mod,
        lessons: mod.lessons.map((l) => (l.id === opened && l.status === "Waiting" ? { ...l, status: "Not Started" as const } : l)),
      }));
    });
  }, []);

  const onSaved = useCallback((lessonId: string, { status, justFinished, nextOpen, missingFrom, loves }: Saved) => {
    setMissing(typeof missingFrom === "number" ? { lessonId, from: missingFrom } : null);
    setOutline((prev) =>
      prev.map((mod) => ({
        ...mod,
        lessons: mod.lessons.map((l) => {
          if (l.id === lessonId && l.status !== "Completed") return { ...l, status: status === "completed" ? "Completed" : "In Progress" };
          return l;
        }),
      })),
    );
    if (nextOpen) openLessonAfter(lessonId);
    if (justFinished) { setJustFinishedId(lessonId); setLessonLoves(loves); }
  }, [openLessonAfter]);

  const saveProgress = useVideoProgress({ courseId: initialData.course.id, onSaved });

  // The end of a video opens the next lesson, so a lost connection must not lose it.
  const saveEnd = useCallback(
    async (lessonId: string, video: HTMLVideoElement) => {
      const report = readVideo(video);
      const answer = (saved: "yes" | "no") => setEnded((now) => (now?.lessonId === lessonId ? { lessonId, saved } : now));
      setEnded({ lessonId, saved: "busy" });
      for (const wait of [0, 2000, 5000]) {
        await new Promise((resolve) => window.setTimeout(resolve, wait));
        if (await saveProgress(lessonId, report, { force: true })) return answer("yes");
      }
      answer("no");
    },
    [saveProgress],
  );

  const handleBeforeSwitch = useCallback(
    (leavingLessonId: string) => {
      const video = videoRef.current;
      if (video && video.currentTime > 1) void saveProgress(leavingLessonId, readVideo(video), { force: true, keepalive: true });
      setConcurrentBlockedMsg(null);
      setDownloadMessage("");
      setChosenTab(null);
    },
    [saveProgress],
  );

  const initialSwitchPayload: SwitchLessonPayload = useMemo(
    () => ({
      module: initialData.module,
      lesson: initialData.lesson,
      progress: initialData.progress,
      playback: initialData.playback,
      lessonVideos: initialData.lessonVideos,
      lessonResources: initialData.lessonResources,
      moduleResources: initialData.moduleResources,
      quizzes: initialData.quizzes,
      lessonQuiz: initialData.lessonQuiz,
      navigation: initialData.navigation,
    }),
    // Only seed on initial server mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const { current, setCurrent, switchingToId, switchError, switchLesson, invalidateCachedLesson } =
    useLessonNavigation({
      courseId: initialData.course.id,
      initialPayload: initialSwitchPayload,
      onBeforeSwitch: handleBeforeSwitch,
    });

  const [selectedVideoSelection, setSelectedVideoSelection] = useState<{
    lessonId: string;
    videoId: string | null;
  }>({ lessonId: current.lesson.id, videoId: current.lessonVideos?.[0]?.id ?? null });
  const selectedVideoId = selectedVideoSelection.lessonId === current.lesson.id
    ? selectedVideoSelection.videoId ?? current.lessonVideos?.[0]?.id ?? null
    : current.lessonVideos?.[0]?.id ?? null;

  // Auto-expand active module whenever lesson switches
  useEffect(() => {
    if (current.module?.id) {
      // Lesson navigation is asynchronous; reveal the module once its active lesson changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedModules((prev) =>
        prev[current.module!.id] ? prev : { ...prev, [current.module!.id]: true },
      );
    }
  }, [current.lesson.id, current.module, current.lessonVideos]);

  // Keep outline completion badge synchronized with current active lesson progress
  const activeLessonStatus = useMemo(() => {
    for (const m of outline) {
      const found = m.lessons.find((l) => l.id === current.lesson.id);
      if (found) {
        if (found.status === "Completed") return "completed" as const;
        if (found.status === "In Progress") return "in_progress" as const;
      }
    }
    return current.progress.status;
  }, [outline, current.lesson.id, current.progress.status]);

  const finished = activeLessonStatus === "completed";
  const { lessonQuiz } = current;
  const quizAnswered = Boolean(lessonQuiz && answeredQuizzes.has(lessonQuiz.id));
  const quizToDo = Boolean(lessonQuiz?.toDo && !quizAnswered);
  const atEnd = !finished && ended?.lessonId === current.lesson.id ? ended : null;
  const missingFrom = atEnd?.saved === "yes" && missing?.lessonId === current.lesson.id ? missing.from : null;
  const playMissing = () => {
    const video = videoRef.current;
    if (!video || missingFrom === null) return;
    video.currentTime = missingFrom;
    void video.play().catch(() => {});
    video.scrollIntoView({ block: "center" });
  };
  const waitingText = finished && quizToDo ? QUIZ_WAITING_TEXT : WAITING_TEXT;
  // From the lesson list, because it knows at once when a lesson opens.
  const nextLesson = useMemo(() => {
    const lessons = outline.flatMap((mod) => mod.lessons);
    return lessons[lessons.findIndex((lesson) => lesson.id === current.lesson.id) + 1] ?? null;
  }, [outline, current.lesson.id]);

  const moduleEnd = finished && nextLesson?.id.split(".")[0] !== current.lesson.id.split(".")[0];

  const requestAuthorizedPlayback = useCallback(
    async (
      targetVideoId?: string | null,
      opts?: { action?: "authorize" | "heartbeat" | "takeover" },
    ) => {
      const action = opts?.action || "authorize";
      try {
        const res = await fetch(
          `/api/student/lessons/${encodeURIComponent(current.lesson.id)}/playback`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              courseId: initialData.course.id,
              videoId: targetVideoId || undefined,
              action,
            }),
          },
        );
        if (res.status === 409) {
          const conflict = (await res.json()) as { error?: string };
          setConcurrentBlockedMsg(
            conflict.error ||
              "Another active device is currently streaming this course. Switch playback to this device to continue.",
          );
          return;
        }
        if (res.ok && action !== "heartbeat") {
          const data = (await res.json()) as {
            playback: SwitchLessonPayload["playback"];
            videoRecordId?: string | null;
          };
          setConcurrentBlockedMsg(null);
          invalidateCachedLesson(current.lesson.id);
          setCurrent((prev) => ({ ...prev, playback: data.playback }));
          if (data.videoRecordId) {
            setSelectedVideoSelection({ lessonId: current.lesson.id, videoId: data.videoRecordId });
          }
        }
      } catch {
        // leave current stream intact
      }
    },
    [current.lesson.id, initialData.course.id, invalidateCachedLesson, setCurrent],
  );

  // Reports what was played, every quarter of a minute.
  useEffect(() => {
    if (!current.playback.directVideoUrl) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (video && !video.paused) void saveProgress(current.lesson.id, readVideo(video));
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [current.lesson.id, current.playback.directVideoUrl, saveProgress]);

  const handleResourceAccess = async (
    scope: "lesson" | "module",
    resourceId: string,
    title: string,
    fileName: string,
    disposition: "download" | "preview",
  ) => {
    setDownloadMessage("");
    setBusyResourceKey(`${scope}:${resourceId}:${disposition}`);
    try {
      const res = await fetch("/api/student/resources/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          resourceId,
          courseId: initialData.course.id,
          moduleId: scope === "module" ? current.module?.id : undefined,
          lessonId: scope === "lesson" ? current.lesson.id : undefined,
          disposition,
        }),
      });
      const payload = (await res.json()) as { url?: string; error?: string; fileName?: string };
      if (!res.ok || !payload.url) {
        setDownloadMessage(payload.error || "Unable to generate signed link.");
        return;
      }

      if (disposition === "preview") {
        setPreviewPdf({
          scope,
          resourceId,
          target: {
            url: payload.url,
            title,
            fileName: payload.fileName || fileName,
          },
        });
      } else {
        window.open(payload.url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setBusyResourceKey(null);
    }
  };

  const toggleOutlineModule = useCallback((modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  }, []);

  const handleSelectLesson = useCallback(
    (targetId: string) => {
      void switchLesson(targetId);
      if (typeof window !== "undefined" && window.innerWidth < 1280) {
        // On phones <main> scrolls, on tablets the document does.
        document.getElementById("student-main")?.scrollTo({ top: 0, behavior: "smooth" });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [switchLesson],
  );

  const totalOutlineLessons = outline.reduce((acc, mod) => acc + mod.lessons.length, 0);
  const completedOutlineLessons = outline.reduce(
    (acc, mod) => acc + mod.lessons.filter((l) => l.status === "Completed").length,
    0,
  );

  // Instant optimistic title/type display from cached outline while switch payload arrives
  const optimisticMeta = switchingToId
    ? outline.reduce<{ moduleNumber: string; lesson: OutlineModuleItem["lessons"][number] } | null>(
        (match, module) => match ?? (() => {
          const lesson = module.lessons.find((item) => item.id === switchingToId);
          return lesson ? { moduleNumber: module.module_number, lesson } : null;
        })(),
        null,
      )
    : null;

  const displayLessonNumber = optimisticMeta?.lesson.lesson_number ?? current.lesson.lesson_number;
  const displayLessonTitle = optimisticMeta?.lesson.title ?? current.lesson.title;
  const displayLessonType = optimisticMeta?.lesson.lesson_type ?? current.lesson.lesson_type;
  const displayModuleNumber = optimisticMeta?.moduleNumber ?? current.module?.module_number;
  const displayDurationSecs = optimisticMeta?.lesson.duration_seconds ?? current.lesson.duration_seconds;

  const formatMins = (secs: number) => (secs ? `${Math.max(1, Math.round(secs / 60))}m` : "");
  const totalPdfs = current.lessonResources.length + current.moduleResources.length;
  const { available: availablePdfs, languages: pdfLanguages, enrolled: hasLevel1 } = useLevel1Pdfs();
  // The shared questions, the practice journey, the saved lessons and the bought voices belong to Level 1.
  const level1 = initialData.course.id === LEVEL_1_ID;
  const enrolled = level1 && hasLevel1;
  const lessonPdfs = (LESSON_PDF_LINKS[current.lesson.id] ?? []).filter((link) => availablePdfs.has(link.key));
  // The lesson PDF opens by itself under the video, until the student picks another tab.
  const activeTab: BelowTab = chosenTab ?? (lessonPdfs.length > 0 ? "lesson-pdf" : "overview");
  const { language: siteLanguage, open: languagesOpen } = useLanguage();
  const firstPdf = lessonPdfs.find((link) => link.key !== "handbook")?.key;
  const firstPdfLanguages = firstPdf ? pdfLanguages[firstPdf] : undefined;

  // The PDF of the lesson is fetched once the video has had time to start, so that its tab opens at once.
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!languagesOpen || !firstPdf || connection?.saveData) return;
    const timer = window.setTimeout(() => {
      const wanted = rememberedLanguage(siteLanguage);
      preparePdf(pdfUrl(firstPdf, firstPdfLanguages?.find((id) => id === wanted)));
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [languagesOpen, firstPdf, firstPdfLanguages, siteLanguage]);

  return (
    <StudentShell
      studentName={initialData.profile.fullName}
      avatarUrl={initialData.profile.avatarUrl}
      mode={initialData.mode}
      notifications={initialData.notifications}
      initialTheme={initialData.initialTheme}
      headerSubtitle={`${initialData.course.title} · Lesson ${displayLessonNumber}`}
      pageContext={`Lesson ${displayLessonNumber}`}
      fullBleed
    >
      <div className="jp-protected-lesson flex min-h-[calc(100vh-4rem)] flex-col xl:flex-row">
        {/* Main Theater Workspace */}
        <div className="min-w-0 flex-1 px-4 pb-6 pt-3 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
            {/* Breadcrumb & Stage Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-[var(--jp-muted)] sm:gap-2">
                <Link href={level1 ? "/student" : "/student?course=level-2"} className="inline-flex min-h-9 items-center gap-1 font-semibold text-[var(--jp-ink)] hover:text-[var(--jp-accent-ink)]">
                  <ArrowLeft className="h-3.5 w-3.5 sm:hidden" />
                  <span>My Courses</span>
                </Link>
                <span aria-hidden="true">/</span>
                {displayModuleNumber && (
                  <>
                    <span className="jp-notation">Mod {displayModuleNumber}</span>
                    <span aria-hidden="true">/</span>
                  </>
                )}
                <span className="jp-notation font-semibold text-[var(--jp-copper-ink)]">
                  Lesson {displayLessonNumber}
                </span>
              </nav>

              <div className="flex flex-wrap items-center gap-2">
                <PortalButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setOutlineOpen((o) => !o)}
                  className="hidden xl:inline-flex"
                >
                  {outlineOpen ? (
                    <PanelRightClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelRightOpen className="h-3.5 w-3.5" />
                  )}
                  <span>{outlineOpen ? "Hide lessons" : "Show lessons"}</span>
                </PortalButton>
              </div>
            </div>

            {switchError && (
              <PortalBanner
                tone="danger"
                action={
                  <PortalButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void switchLesson(switchingToId || current.lesson.id, { pushHistory: false })}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </PortalButton>
                }
              >
                {switchError}
              </PortalBanner>
            )}

            {/* Persistent Protected Video Stage */}
            <section
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Lesson video player"
              className="relative -mx-4 overflow-hidden border-y border-[var(--jp-border)] bg-[var(--jp-deep)] shadow-[var(--jp-shadow-soft)] select-none sm:mx-0 sm:rounded-xl sm:border"
            >
              {concurrentBlockedMsg ? (
                <div className="flex aspect-video w-full flex-col items-center justify-center bg-[var(--jp-sidebar)] px-6 text-center text-white">
                  <Shield className="h-10 w-10 text-[#E4C29F]" />
                  <p className="mt-3 font-serif text-xl">Active Stream Detected on Another Device</p>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
                    {concurrentBlockedMsg}
                  </p>
                  <PortalButton
                    variant="copper"
                    className="mt-5"
                    onClick={() =>
                      void requestAuthorizedPlayback(selectedVideoId, { action: "takeover" })
                    }
                  >
                    Stop Other Stream &amp; Play Here
                  </PortalButton>
                </div>
              ) : current.playback.directVideoUrl ? (
                <div className="relative w-full">
                  {switchingToId && (
                    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/60 text-white">
                      <Loader2 className="h-6 w-6 animate-spin text-[#E4C29F]" />
                    </div>
                  )}
                  <LessonVideo
                    key={current.lesson.id}
                    ref={videoRef}
                    src={current.playback.directVideoUrl}
                    lessonId={current.lesson.id}
                    title={current.lesson.title}
                    poster={lessonThumb(current.lesson.id)}
                    onLoadedMetadata={() => {
                      // NOTEBOOK-PAUSED: if(new URLSearchParams(window.location.search).has("notes"))setChosenTab("notes");
                      const timestamp = new URLSearchParams(window.location.search).get("t");
                      if(videoRef.current && timestamp && Number.isFinite(Number(timestamp))) {
                        videoRef.current.currentTime=Math.max(0,Number(timestamp));
                      } else if (videoRef.current && current.progress.last_position_seconds > 2 && current.progress.last_position_seconds < videoRef.current.duration - 5) {
                        videoRef.current.currentTime = current.progress.last_position_seconds;
                      }
                    }}
                    onTimeUpdate={() => { if (videoRef.current) readVideo(videoRef.current); }}
                    onPlayingChange={(playing) => {
                      if (playing) setEnded(null);
                      if (videoRef.current) void saveProgress(current.lesson.id, readVideo(videoRef.current), { force: true });
                    }}
                    onEnded={() => {
                      if (videoRef.current) void saveEnd(current.lesson.id, videoRef.current);
                    }}
                    endAction={
                      missingFrom !== null ? (
                        <PortalButton onClick={playMissing}>Play the missing part</PortalButton>
                      ) : finished && quizToDo ? (
                        <PortalButton onClick={() => quizRef.current?.scrollIntoView({ block: "start" })}>Read the story</PortalButton>
                      ) : null
                    }
                  />
                </div>
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center px-6 text-center text-white/90">
                  {switchingToId ? (
                    <>
                      <Loader2 className="h-7 w-7 animate-spin text-[#E4C29F]" />
                      <p className="mt-2.5 text-sm text-white/80">Preparing lesson video...</p>
                    </>
                  ) : (
                    <>
                      <Video className="h-10 w-10 text-[#E4C29F]" />
                      <p className="mt-3 font-serif text-xl">This video is not available yet</p>
                      <p className="mt-2 max-w-md text-xs leading-relaxed text-white/70">
                        {current.playback.protection.drmSupportedNote}
                      </p>
                    </>
                  )}
                </div>
              )}

            </section>

            {enrolled && <VoiceOffer lessonId={current.lesson.id} owned={initialData.voices} />}

            {/* Multi-part video selector when a lesson has multiple ready video assets */}
            {current.lessonVideos && current.lessonVideos.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--jp-border)] pb-4 text-xs">
                <span className="font-semibold text-[var(--jp-muted)]">Lesson Parts:</span>
                {current.lessonVideos.map((vid, idx) => (
                  <PortalButton
                    key={vid.id}
                    variant={selectedVideoId === vid.id ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => void requestAuthorizedPlayback(vid.id)}
                  >
                    Part {idx + 1}: {current.lesson.id.startsWith("5.") ? current.lesson.title : vid.video_title}
                  </PortalButton>
                ))}
              </div>
            )}

            {/* Editorial Lesson Header + Prev / Mark Complete / Next Controls */}
            <header className="flex flex-col justify-between gap-4 border-b border-[var(--jp-border)] pb-5 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--jp-muted)]">
                  <span className="jp-notation font-semibold text-[var(--jp-copper-ink)]">
                    Lesson {displayLessonNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{displayLessonType}</span>
                  {displayDurationSecs > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="jp-notation">{formatMins(displayDurationSecs)}</span>
                    </>
                  )}
                  {activeLessonStatus === "completed" && (
                    <PortalBadge variant="sage">Completed</PortalBadge>
                  )}
                </div>
                <h1 className="mt-2 font-serif text-[clamp(1.45rem,2.8vw,2.25rem)] leading-[1.15] text-[var(--jp-ink)]">
                  {displayLessonTitle}
                </h1>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="grid grid-cols-2 gap-2.5 sm:contents">
                  {current.navigation.previous ? (
                    <a
                      href={`/student/courses/${initialData.course.id}/lessons/${current.navigation.previous.id}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        void switchLesson(current.navigation.previous!.id);
                      }}
                      className="jp-button jp-button--secondary jp-button--sm sm:order-1"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Previous
                    </a>
                  ) : (
                    <span className="sm:hidden" />
                  )}

                  {nextLesson && (nextLesson.status === "Locked" ? (
                    <PortalLinkButton href={ENROLL_URL} size="sm" className="sm:order-3">
                      Next
                      <ArrowRight className="h-3.5 w-3.5" />
                    </PortalLinkButton>
                  ) : (
                    <PortalButton
                      variant={finished ? "primary" : "secondary"}
                      size="sm"
                      disabled={nextLesson.status === "Waiting"}
                      title={nextLesson.status === "Waiting" ? waitingText : undefined}
                      className="sm:order-3"
                      onClick={() => void switchLesson(nextLesson.id)}
                    >
                      Next
                      <ArrowRight className="h-3.5 w-3.5" />
                    </PortalButton>
                  ))}
                </div>
              </div>
            </header>

            {atEnd?.saved === "no" ? (
              <PortalBanner>
                <p>The end of this video could not be saved. Check your internet connection and try again.</p>
                <button className="block underline" onClick={() => { if (videoRef.current) void saveEnd(current.lesson.id, videoRef.current); }}>Save it now</button>
              </PortalBanner>
            ) : missingFrom !== null ? (
              <PortalBanner>
                <p>A part of this video has not been played yet. Play it from {Math.floor(missingFrom / 60)}:{String(missingFrom % 60).padStart(2, "0")}, without moving the bar, and {quizToDo ? "the story opens" : nextLesson ? "the next lesson opens" : "the lesson is finished"}.</p>
                <button className="block underline" onClick={playMissing}>Play the missing part</button>
              </PortalBanner>
            ) : nextLesson?.status === "Waiting" && !quizToDo && (
              <p className="text-sm leading-relaxed text-[var(--jp-muted)]">When you have watched this video to the end, the next lesson opens.</p>
            )}

            {justFinishedId === current.lesson.id && (
              <PortalBanner tone="success" icon={<CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[var(--jp-accent-ink)]" />}>
                {Boolean(lessonLoves) && <p>{lessonLoves === 10 ? "Ten" : lessonLoves} loves for you. Thank you for staying with it.</p>}
                {/* NOTEBOOK-PAUSED: <button className="block underline" onClick={()=>setChosenTab("notes")}>What do you want to remember from this lesson?</button> */}
                {enrolled && moduleEnd && (
                  <>
                    <button className="block underline" onClick={() => setChosenTab("ask")}>
                      You have finished {current.module?.title}. What did you love most? Was anything not clear?
                    </button>
                    <a href="/student/progress" className="block underline">Close this module with practice</a>
                  </>
                )}
                {quizToDo
                  ? nextLesson ? "Beautiful. There is a short story for you below. Answer its questions, and your next lesson opens." : "Beautiful. You have seen every lesson. One last story waits for you below."
                  : nextLesson ? "Beautiful. Your next lesson is open." : "Beautiful. You have seen every lesson."}
              </PortalBanner>
            )}

            {lessonQuiz?.toDo && (
              finished ? (
                <div ref={quizRef} className="scroll-mt-20">
                  <LessonQuiz
                    key={lessonQuiz.id}
                    quizId={lessonQuiz.id}
                    onAnswered={() => {
                      setAnsweredQuizzes((known) => new Set(known).add(lessonQuiz.id));
                      invalidateCachedLesson(current.lesson.id);
                      openLessonAfter(current.lesson.id);
                    }}
                    onNext={nextLesson ? () => handleSelectLesson(nextLesson.id) : undefined}
                  />
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-[var(--jp-muted)]">
                  {lessonQuiz.questionCount === 1
                    ? "When you finish this video, a short story opens here. After its question the next lesson opens."
                    : "When you finish this video, a short story opens here. After its questions the next lesson opens."}
                </p>
              )
            )}

            {enrolled&&(!nextLesson||current.lesson.id==="2.7"&&finished)&&<Journey key={justFinishedId} reviewOnly/>}
            {level1 && <SaveLessonButton lessonId={current.lesson.id} title={current.lesson.title} />}

            {/* Tabbed Learning Workspace (Overview / Curriculum on <xl / Resources / Quiz) */}
            <div>
              <PortalTabs
                ariaLabel="Lesson workspace tabs"
                activeId={activeTab}
                onChange={setChosenTab}
                tabs={[
                  ...(lessonPdfs.length > 0 ? [{ id: "lesson-pdf" as const, label: "Lesson PDF" }] : []),
                  { id: "overview", label: "Overview" },
                  // NOTEBOOK-PAUSED: {id:"notes",label:"My notes"},
                  ...(enrolled?[{id:"ask" as const,label:"Ask & Share"}]:[]),
                  {
                    id: "curriculum",
                    label: "Lessons",
                    badge: `${completedOutlineLessons}/${totalOutlineLessons}`,
                  },
                  ...(totalPdfs > 0 ? [{ id: "resources" as const, label: "Downloads", badge: totalPdfs }] : []),
                  ...(current.quizzes.length > 0
                    ? [{ id: "quiz" as const, label: "Quiz", badge: current.quizzes.length }]
                    : []),
                ]}
              />

              <div className="pt-5 sm:pt-6">
                {(activeTab === "notes" || (activeTab === "ask" && enrolled)) && (
                  <Journal
                    key={current.lesson.id + activeTab}
                    lesson={current.lesson.id}
                    ask={activeTab === "ask"}
                    position={() => Math.floor(videoRef.current?.currentTime ?? 0)}
                    seek={(seconds) => {
                      const video = videoRef.current;
                      if (!video) return;
                      video.currentTime = seconds;
                      void video.play().catch(() => {});
                    }}
                    moduleEnd={moduleEnd}
                  />
                )}
                {activeTab === "curriculum" && (
                  <div className={outlineOpen ? "xl:hidden" : undefined}>
                    <LessonCurriculum
                      variant="inline"
                      courseId={initialData.course.id}
                      outline={outline}
                      activeLessonId={current.lesson.id}
                      switchingToId={switchingToId}
                      expandedModules={expandedModules}
                      onToggleModule={toggleOutlineModule}
                      onSelectLesson={handleSelectLesson}
                    />
                  </div>
                )}

                {activeTab === "overview" && (
                  <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                    <div>
                      <p className="jp-page-eyebrow">About This Lesson</p>
                      <p className="mt-3 text-[15px] leading-relaxed text-[var(--jp-ink)]">
                        {current.lesson.content_markdown || current.lesson.description}
                      </p>

                      {current.module && (
                        <div className="mt-6 border-t border-[var(--jp-border)] pt-5">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-muted)]">
                            Chapter Context · Module {current.module.module_number}
                          </p>
                          <p className="mt-1.5 font-serif text-lg text-[var(--jp-ink)]">
                            {current.module.title}
                          </p>
                        </div>
                      )}
                    </div>

                    <PortalSurface variant="soft" className="flex flex-col justify-between p-6">
                      <div>
                        <p className="jp-page-eyebrow">Guided Practice</p>
                        <p className="mt-2.5 text-sm leading-relaxed text-[var(--jp-ink)]">
                          {current.lesson.practice_instructions}
                        </p>
                      </div>

                      <div className="mt-6 space-y-3 border-t border-[var(--jp-border)] pt-4">
                        <PortalLinkButton href="/student/kirtan-guide" variant="secondary" className="w-full">
                          <Music className="h-4 w-4 text-[var(--jp-copper-ink)]" />
                          Open Kirtan Guide
                        </PortalLinkButton>
                        {PRACTICE_STUDIO_ENABLED && (
                          <PortalLinkButton href="/practice-studio" variant="quiet" size="sm" className="w-full">
                            Open Practice Studio
                          </PortalLinkButton>
                        )}
                      </div>
                    </PortalSurface>
                  </div>
                )}

                {activeTab === "lesson-pdf" && lessonPdfs.length > 0 && (
                  <LessonPdfTab key={current.lesson.id} links={lessonPdfs} languages={pdfLanguages} />
                )}

                {activeTab === "resources" && (
                  <div className="space-y-6">
                    {downloadMessage && <PortalBanner tone="warning">{downloadMessage}</PortalBanner>}

                    {totalPdfs === 0 ? (
                      <PortalEmptyState
                        icon={<FileText className="h-5 w-5" />}
                        title="No PDF sheets attached yet"
                        description="Lesson study sheets and module workbooks will appear here as soon as they are published."
                      />
                    ) : (
                      <div className="space-y-8">
                        {current.lessonResources.length > 0 && (
                          <div>
                            <p className="jp-page-eyebrow mb-3">
                              Lesson PDFs ({current.lessonResources.length})
                            </p>
                            <PortalSurface className="divide-y divide-[var(--jp-border)]">
                              {current.lessonResources.map((r) => (
                                <div
                                  key={r.id}
                                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                                >
                                  <div className="flex min-w-0 items-start gap-3.5">
                                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-[var(--jp-ink)]">{r.title}</p>
                                      {r.description && (
                                        <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">
                                          {r.description}
                                        </p>
                                      )}
                                      <p className="jp-notation mt-1 truncate text-xs text-[var(--jp-muted)]">
                                        {r.file_name} · {formatPdfBytes(r.file_size_bytes)}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <PortalButton
                                      variant="secondary"
                                      size="sm"
                                      disabled={busyResourceKey !== null}
                                      onClick={() =>
                                        void handleResourceAccess("lesson", r.id, r.title, r.file_name, "preview")
                                      }
                                    >
                                      <Eye className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                                      Preview
                                    </PortalButton>
                                    <PortalButton
                                      variant="primary"
                                      size="sm"
                                      disabled={busyResourceKey !== null}
                                      onClick={() =>
                                        void handleResourceAccess("lesson", r.id, r.title, r.file_name, "download")
                                      }
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      Download
                                    </PortalButton>
                                  </div>
                                </div>
                              ))}
                            </PortalSurface>
                          </div>
                        )}

                        {current.moduleResources.length > 0 && (
                          <div>
                            <p className="jp-page-eyebrow mb-3">
                              Module Study Guides ({current.moduleResources.length})
                            </p>
                            <PortalSurface className="divide-y divide-[var(--jp-border)]">
                              {current.moduleResources.map((r) => (
                                <div
                                  key={r.id}
                                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                                >
                                  <div className="flex min-w-0 items-start gap-3.5">
                                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-[var(--jp-ink)]">{r.title}</p>
                                      {r.description && (
                                        <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">
                                          {r.description}
                                        </p>
                                      )}
                                      <p className="jp-notation mt-1 truncate text-xs text-[var(--jp-muted)]">
                                        {r.file_name} · {formatPdfBytes(r.file_size_bytes)}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <PortalButton
                                      variant="secondary"
                                      size="sm"
                                      disabled={busyResourceKey !== null}
                                      onClick={() =>
                                        void handleResourceAccess("module", r.id, r.title, r.file_name, "preview")
                                      }
                                    >
                                      <Eye className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                                      Preview
                                    </PortalButton>
                                    <PortalButton
                                      variant="primary"
                                      size="sm"
                                      disabled={busyResourceKey !== null}
                                      onClick={() =>
                                        void handleResourceAccess("module", r.id, r.title, r.file_name, "download")
                                      }
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      Download
                                    </PortalButton>
                                  </div>
                                </div>
                              ))}
                            </PortalSurface>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <PdfPreviewModal
                  target={previewPdf?.target ?? null}
                  onClose={() => setPreviewPdf(null)}
                  onDownload={
                    previewPdf
                      ? () =>
                          void handleResourceAccess(
                            previewPdf.scope,
                            previewPdf.resourceId,
                            previewPdf.target.title,
                            previewPdf.target.fileName,
                            "download",
                          )
                      : undefined
                  }
                />

                {activeTab === "quiz" && (
                  <div className="space-y-6">
                    {current.quizzes.map((q) => (
                      <QuizRunner key={q.id} quizId={q.id} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Memoized Course Curriculum Sidebar (Desktop xl+) */}
        {outlineOpen && (
          <div className="hidden xl:block">
            <LessonCurriculum
              variant="sidebar"
              courseId={initialData.course.id}
              outline={outline}
              activeLessonId={current.lesson.id}
              switchingToId={switchingToId}
              expandedModules={expandedModules}
              onToggleModule={toggleOutlineModule}
              onSelectLesson={handleSelectLesson}
            />
          </div>
        )}
      </div>
    </StudentShell>
  );
}
