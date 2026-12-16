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
  Maximize2,
  Minimize2,
  Music,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Shield,
  Video,
} from "lucide-react";
import { StudentShell, type NotificationItem, type ThemePreference } from "@/components/student/StudentShell";
import { PdfPreviewModal, formatPdfBytes, type PdfPreviewTarget } from "@/components/student/PdfPreviewModal";
import { BunnyLessonPlayer } from "@/components/student/BunnyLessonPlayer";
import { OfflineDownloadControl } from "@/components/student/OfflineDownloadControl";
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
import {
  useVideoProgress,
  type LessonProgressStatus,
} from "@/hooks/useVideoProgress";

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
} & SwitchLessonPayload;

type BelowTab = "overview" | "curriculum" | "resources" | "quiz";

export function LessonPlayerClient({ initialData }: { initialData: LessonPlayerData }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);

  const [outline, setOutline] = useState<OutlineModuleItem[]>(initialData.outline);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => ({
    [initialData.module?.id || "module-1"]: true,
  }));
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<BelowTab>("overview");
  const [isTheaterFullscreen, setIsTheaterFullscreen] = useState(false);

  const [concurrentBlockedMsg, setConcurrentBlockedMsg] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState("");
  const [busyResourceKey, setBusyResourceKey] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    target: PdfPreviewTarget;
    scope: "lesson" | "module";
    resourceId: string;
  } | null>(null);

  const updateOutlineStatus = useCallback((lessonId: string, nextStatus: LessonProgressStatus) => {
    const mapped =
      nextStatus === "completed"
        ? ("Completed" as const)
        : nextStatus === "in_progress"
          ? ("In Progress" as const)
          : ("Not Started" as const);

    setOutline((prev) =>
      prev.map((mod) => ({
        ...mod,
        lessons: mod.lessons.map((l) => (l.id === lessonId ? { ...l, status: mapped } : l)),
      })),
    );
  }, []);

  const { savingProgress, trackCurrentPosition, saveProgress, flushLessonProgress } =
    useVideoProgress({
      courseId: initialData.course.id,
      onStatusUpdated: updateOutlineStatus,
    });

  const handleBeforeSwitch = useCallback(
    (leavingLessonId: string) => {
      if (videoRef.current && videoRef.current.currentTime > 1) {
        trackCurrentPosition(leavingLessonId, videoRef.current.currentTime);
      }
      flushLessonProgress(leavingLessonId);
      setConcurrentBlockedMsg(null);
      setDownloadMessage("");
      setActiveTab("overview");
    },
    [flushLessonProgress, trackCurrentPosition],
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

  // Warm DNS/TLS connections to Bunny Stream embed & CDN once when entering lesson workspace
  useEffect(() => {
    const hosts = [
      "https://iframe.mediadelivery.net",
      "https://assets.mediadelivery.net",
    ];
    const added: HTMLLinkElement[] = [];
    for (const href of hosts) {
      if (!document.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = href;
        link.crossOrigin = "anonymous";
        document.head.appendChild(link);
        added.push(link);
      }
    }
    return () => {
      added.forEach((l) => l.remove());
    };
  }, []);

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

  useEffect(() => {
    const onFsChange = () => {
      setIsTheaterFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleTheaterFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await stageRef.current.requestFullscreen();
      }
    } catch {
      // ignore if restricted
    }
  };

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

  const handleBunnyProgressTick = useCallback(
    (seconds: number, durationSeconds: number) => {
      trackCurrentPosition(current.lesson.id, seconds);
      const pct = durationSeconds > 0 ? seconds / durationSeconds : 0;
      void saveProgress(current.lesson.id, {
        status: pct >= 0.92 ? "completed" : undefined,
        positionSeconds: seconds,
        watchSeconds: seconds,
      });
    },
    [current.lesson.id, saveProgress, trackCurrentPosition],
  );

  const handleBunnyPaused = useCallback(
    (seconds: number) => {
      trackCurrentPosition(current.lesson.id, seconds);
      void saveProgress(current.lesson.id, {
        positionSeconds: seconds,
        watchSeconds: seconds,
        force: true,
      });
    },
    [current.lesson.id, saveProgress, trackCurrentPosition],
  );

  const handleBunnyCompleted = useCallback(
    (durationSeconds: number) => {
      void saveProgress(current.lesson.id, {
        status: "completed",
        positionSeconds: durationSeconds > 0 ? durationSeconds : undefined,
        watchSeconds: durationSeconds > 0 ? durationSeconds : undefined,
        force: true,
      });
    },
    [current.lesson.id, saveProgress],
  );

  // Fallback local <video> periodic position save
  useEffect(() => {
    if (!current.playback.directVideoUrl) return;
    const interval = window.setInterval(() => {
      const vid = videoRef.current;
      if (vid && !vid.paused && vid.currentTime > 1) {
        const pos = Math.floor(vid.currentTime);
        trackCurrentPosition(current.lesson.id, pos);
        void saveProgress(current.lesson.id, { positionSeconds: pos, watchSeconds: pos });
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [current.lesson.id, current.playback.directVideoUrl, saveProgress, trackCurrentPosition]);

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
                <Link href="/student" className="inline-flex min-h-9 items-center gap-1 font-semibold text-[var(--jp-ink)] hover:text-[var(--jp-accent)]">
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
                {(current.playback.embedUrl || current.playback.directVideoUrl) && (
                  <PortalButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void toggleTheaterFullscreen()}
                    title="Theater fullscreen"
                    className="hidden sm:inline-flex"
                  >
                    {isTheaterFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                    <span>Theater Fullscreen</span>
                  </PortalButton>
                )}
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
                  <span>{outlineOpen ? "Hide Curriculum" : "Show Curriculum"}</span>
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
              ref={stageRef}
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
              ) : current.playback.embedUrl ? (
                <BunnyLessonPlayer
                  embedUrl={current.playback.embedUrl}
                  title={`${current.lesson.lesson_number} ${current.lesson.title}`}
                  thumbnailUrl={current.playback.thumbnailUrl}
                  expiresAt={current.playback.expiresAt}
                  startPositionSeconds={current.progress.last_position_seconds}
                  isSwitching={Boolean(switchingToId)}
                  onProgressTick={handleBunnyProgressTick}
                  onPaused={handleBunnyPaused}
                  onCompleted={handleBunnyCompleted}
                  onHeartbeat={() =>
                    void requestAuthorizedPlayback(selectedVideoId, { action: "heartbeat" })
                  }
                  onRetryStream={() => void requestAuthorizedPlayback(selectedVideoId)}
                />
              ) : current.playback.directVideoUrl ? (
                <div className="relative aspect-video w-full">
                  {switchingToId && (
                    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/60 text-white">
                      <Loader2 className="h-6 w-6 animate-spin text-[#E4C29F]" />
                    </div>
                  )}
                  <video
                    ref={videoRef}
                    src={current.playback.directVideoUrl}
                    controls
                    preload="metadata"
                    controlsList="nodownload"
                    disablePictureInPicture
                    onLoadedMetadata={() => {
                      if (videoRef.current && current.progress.last_position_seconds > 2) {
                        videoRef.current.currentTime = current.progress.last_position_seconds;
                      }
                    }}
                    onPause={() => {
                      if (videoRef.current) {
                        const pos = Math.floor(videoRef.current.currentTime);
                        trackCurrentPosition(current.lesson.id, pos);
                        void saveProgress(current.lesson.id, {
                          positionSeconds: pos,
                          watchSeconds: pos,
                          force: true,
                        });
                      }
                    }}
                    onEnded={() =>
                      void saveProgress(current.lesson.id, { status: "completed", force: true })
                    }
                    className="h-full w-full bg-black"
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
                      <p className="mt-3 font-serif text-xl">Bunny Stream Video Slot Ready</p>
                      <p className="mt-2 max-w-md text-xs leading-relaxed text-white/70">
                        {current.playback.protection.drmSupportedNote}
                      </p>
                    </>
                  )}
                </div>
              )}

              {isTheaterFullscreen && (
                <button
                  type="button"
                  onClick={() => void toggleTheaterFullscreen()}
                  className="absolute right-3 top-3 z-30 inline-flex items-center gap-1 rounded-md bg-black/70 px-3 py-1.5 text-xs text-white/95 hover:bg-black"
                >
                  <Minimize2 className="h-3.5 w-3.5" /> Exit Fullscreen
                </button>
              )}
            </section>

            <OfflineDownloadControl
              courseId={initialData.course.id}
              lessonId={current.lesson.id}
              lessonNumber={displayLessonNumber}
              videoRecordId={selectedVideoId}
              title={displayLessonTitle}
            />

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
                    Part {idx + 1}: {vid.video_title}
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
                <PortalButton
                  variant={activeLessonStatus === "completed" ? "secondary" : "primary"}
                  size="sm"
                  disabled={savingProgress}
                  className="w-full sm:order-2 sm:w-auto"
                  onClick={() =>
                    void saveProgress(current.lesson.id, {
                      status: activeLessonStatus === "completed" ? "in_progress" : "completed",
                      force: true,
                    })
                  }
                >
                  <CheckCircle2
                    className={`h-4 w-4 ${
                      activeLessonStatus === "completed" ? "text-[var(--jp-accent)]" : ""
                    }`}
                  />
                  {activeLessonStatus === "completed" ? "Completed" : "Mark Complete"}
                </PortalButton>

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

                  {current.navigation.next ? (
                    <a
                      href={`/student/courses/${initialData.course.id}/lessons/${current.navigation.next.id}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        void switchLesson(current.navigation.next!.id);
                      }}
                      className="jp-button jp-button--secondary jp-button--sm sm:order-3"
                    >
                      Next
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            </header>

            {/* Tabbed Learning Workspace (Overview / Curriculum on <xl / Resources / Quiz) */}
            <div>
              <PortalTabs
                ariaLabel="Lesson workspace tabs"
                activeId={activeTab}
                onChange={setActiveTab}
                tabs={[
                  { id: "overview", label: "Overview" },
                  {
                    id: "curriculum",
                    label: "Curriculum",
                    badge: `${completedOutlineLessons}/${totalOutlineLessons}`,
                  },
                  { id: "resources", label: "Downloads", badge: totalPdfs },
                  ...(current.quizzes.length > 0
                    ? [{ id: "quiz" as const, label: "Quiz", badge: current.quizzes.length }]
                    : []),
                ]}
              />

              <div className="pt-5 sm:pt-6">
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
                        <PortalLinkButton href="/practice-studio" variant="quiet" size="sm" className="w-full">
                          Open Practice Studio
                        </PortalLinkButton>
                        <p className="flex items-start gap-2 text-xs text-[var(--jp-muted)]">
                          <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--jp-accent)]" />
                          <span>{current.playback.protection.drmSupportedNote}</span>
                        </p>
                      </div>
                    </PortalSurface>
                  </div>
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
                                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent)]" />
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
