"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Film,
  Lock,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  buildTusFileFingerprint,
  BunnyTusUploadTask,
  loadStoredTusSession,
  type TusUploadAuth,
  type TusUploadProgress,
} from "@/lib/video/tusBrowserUploader";

type CourseOption = { id: string; title: string; slug: string };
type ModuleOption = { id: string; course_id: string; module_number: string; title: string; sort_order: number };
type LessonOption = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_number: string;
  title: string;
  sort_order: number;
};

type AdminVideoRow = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_id: string;
  bunny_library_id: string;
  bunny_collection_id: string | null;
  bunny_video_id: string;
  video_title: string;
  original_file_name: string;
  description: string | null;
  video_duration_seconds: number | null;
  video_size_bytes: number | null;
  thumbnail_url: string | null;
  playback_url: string | null;
  processing_status: "pending" | "uploading" | "uploaded" | "processing" | "ready" | "failed";
  upload_status: "pending" | "uploading" | "uploaded" | "completed" | "failed" | "cancelled";
  encode_progress: number;
  is_published: boolean;
  display_order: number;
  replaces_video_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

type BunnyStatusSummary = {
  configured: boolean;
  hasLibraryId: boolean;
  hasApiKey: boolean;
  hasTokenKey: boolean;
  hasCdnHostname: boolean;
  hasWebhookSecret: boolean;
  libraryId: string | null;
};

type AdminVideosPayload = {
  bunnyStatus: BunnyStatusSummary;
  courses: CourseOption[];
  modules: ModuleOption[];
  lessons: LessonOption[];
  videos: AdminVideoRow[];
  pagination: { page: number; pageSize: number; total: number };
};

const TOKEN_STORAGE_KEY = "jp_admin_resources_token";

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDuration(secs: number | null | undefined): string {
  if (!secs || secs <= 0) return "—";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function AdminCourseVideosPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeTaskRef = useRef<BunnyTusUploadTask | null>(null);
  const activeUploadRowIdRef = useRef<string | null>(null);

  const [adminToken, setAdminToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authNeeded, setAuthNeeded] = useState(false);

  const [payload, setPayload] = useState<AdminVideosPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterModuleId, setFilterModuleId] = useState("");
  const [filterLessonId, setFilterLessonId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Upload / Replace Form
  const [courseId, setCourseId] = useState("recorded-bhakti-foundation");
  const [moduleId, setModuleId] = useState("module-1");
  const [lessonId, setLessonId] = useState("1.1");
  const [videoTitle, setVideoTitle] = useState("");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [autoPublishWhenReady, setAutoPublishWhenReady] = useState(true);
  const [replaceTarget, setReplaceTarget] = useState<AdminVideoRow | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeHint, setResumeHint] = useState<string>("");
  const [dragActive, setDragActive] = useState(false);

  // Live TUS Upload State
  const [transferState, setTransferState] = useState<"idle" | "initializing" | "uploading" | "paused" | "syncing">("idle");
  const [progress, setProgress] = useState<TusUploadProgress>({
    bytesUploaded: 0,
    bytesTotal: 0,
    percentage: 0,
    speedBytesPerSec: 0,
  });
  const [transferMessage, setTransferMessage] = useState("");

  // Row Actions
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingRow, setEditingRow] = useState<AdminVideoRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editOrder, setEditOrder] = useState("1");
  const [linkVideoId, setLinkVideoId] = useState("");
  const [linkMessage, setLinkMessage] = useState("");
  const [previewData, setPreviewData] = useState<{
    title: string;
    embedUrl: string | null;
    note: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
      if (saved) {
        setAdminToken(saved);
        setTokenInput(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const authHeaders = useCallback(
    (tokenOverride?: string): HeadersInit => {
      const token = (tokenOverride ?? adminToken).trim();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    [adminToken],
  );

  const loadVideos = useCallback(
    async (tokenOverride?: string) => {
      setLoading(true);
      setStatusError("");
      try {
        const params = new URLSearchParams({ courseId });
        if (filterModuleId) params.set("moduleId", filterModuleId);
        if (filterLessonId) params.set("lessonId", filterLessonId);
        if (filterStatus) params.set("status", filterStatus);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/admin/videos?${params.toString()}`, {
          headers: authHeaders(tokenOverride),
          cache: "no-store",
        });

        if (res.status === 401 || res.status === 403) {
          setAuthNeeded(true);
          setPayload(null);
          return;
        }

        const data = (await res.json()) as AdminVideosPayload & { error?: string };
        if (!res.ok) {
          setStatusError(data.error || "Failed to load course videos.");
          return;
        }

        setAuthNeeded(false);
        setPayload(data);
      } catch {
        setStatusError("Network error while loading course videos.");
      } finally {
        setLoading(false);
      }
    },
    [authHeaders, courseId, filterLessonId, filterModuleId, filterStatus, search],
  );

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  // Smart fallback status sync: only runs while at least one video is actively processing in Bunny
  const processingIds = useMemo(
    () =>
      (payload?.videos ?? [])
        .filter((v) => v.processing_status === "processing" || v.processing_status === "uploaded")
        .map((v) => v.id),
    [payload],
  );

  useEffect(() => {
    if (processingIds.length === 0) return;
    const timer = window.setInterval(() => {
      void Promise.all(
        processingIds.slice(0, 3).map((id) =>
          fetch(`/api/admin/videos/${encodeURIComponent(id)}/sync`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ uploadState: "sync" }),
          }),
        ),
      ).then(() => loadVideos());
    }, 8000);
    return () => window.clearInterval(timer);
  }, [processingIds, authHeaders, loadVideos]);

  const unlockWithToken = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    setAdminToken(cleaned);
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
    void loadVideos(cleaned);
  };

  const modules = useMemo(() => payload?.modules ?? [], [payload]);
  const lessons = useMemo(() => payload?.lessons ?? [], [payload]);
  const lessonsInSelectedModule = useMemo(
    () => lessons.filter((l) => l.module_id === moduleId),
    [lessons, moduleId],
  );

  const handleFileChosen = (file: File | null) => {
    setStatusError("");
    setStatusSuccess("");
    setResumeHint("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    const validExt = [".mp4", ".mov", ".m4v", ".webm", ".mkv"].some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setStatusError("Supported video formats: .mp4, .mov, .m4v, .webm, .mkv");
      return;
    }
    setSelectedFile(file);
    if (!videoTitle.trim()) {
      setVideoTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    }
    const fp = buildTusFileFingerprint(file, lessonId);
    const saved = loadStoredTusSession(fp);
    if (saved) {
      setResumeHint(
        `Detected previous partial upload (${saved.fileName}). Starting will automatically resume from Bunny's last received byte offset.`,
      );
    }
  };

  const runUpload = async (existingSession?: { auth: TusUploadAuth; rowId: string; uploadUrl?: string | null }) => {
    if (!selectedFile) {
      setStatusError("Please select a video file first.");
      return;
    }
    if (!videoTitle.trim()) {
      setStatusError("Please enter a video title.");
      return;
    }
    if (transferState === "uploading" || transferState === "initializing") return;

    setStatusError("");
    setStatusSuccess("");

    let uploadAuth: TusUploadAuth;
    let rowId: string;
    let existingUrl: string | null = existingSession?.uploadUrl ?? null;

    if (existingSession) {
      uploadAuth = existingSession.auth;
      rowId = existingSession.rowId;
    } else {
      setTransferState("initializing");
      setTransferMessage("Creating Bunny Stream video entry & upload signature...");
      const initRes = await fetch("/api/admin/videos/init", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          courseId,
          moduleId,
          lessonId,
          videoTitle: videoTitle.trim(),
          description: description.trim() || undefined,
          originalFileName: selectedFile.name,
          mimeType: selectedFile.type || "video/mp4",
          fileSizeBytes: selectedFile.size,
          displayOrder: Number(displayOrder || 1) || 1,
          replaceVideoId: replaceTarget?.id,
          autoPublishWhenReady: replaceTarget ? false : autoPublishWhenReady,
        }),
      });

      const initJson = (await initRes.json()) as {
        error?: string;
        video?: AdminVideoRow;
        uploadAuth?: TusUploadAuth;
      };

      if (!initRes.ok || !initJson.video || !initJson.uploadAuth) {
        setTransferState("idle");
        setTransferMessage("");
        setStatusError(initJson.error || "Could not initialize direct Bunny upload.");
        return;
      }

      uploadAuth = initJson.uploadAuth;
      rowId = initJson.video.id;
      const stored = loadStoredTusSession(buildTusFileFingerprint(selectedFile, lessonId));
      existingUrl = stored?.uploadUrl ?? null;
    }

    activeUploadRowIdRef.current = rowId;
    const fp = buildTusFileFingerprint(selectedFile, lessonId);
    const task = new BunnyTusUploadTask({
      file: selectedFile,
      auth: uploadAuth,
      fingerprint: fp,
      courseVideoRowId: rowId,
      existingUploadUrl: existingUrl,
      onProgress: (p) => setProgress(p),
      onStatus: (msg) => setTransferMessage(msg),
    });

    activeTaskRef.current = task;
    setTransferState("uploading");
    setTransferMessage("Uploading chunks directly to Bunny Stream...");

    try {
      const outcome = await task.start();
      if (outcome.status === "paused") {
        setTransferState("paused");
        setTransferMessage("Upload paused. Click Resume Transfer to continue from saved byte offset.");
        return;
      }
      if (outcome.status === "cancelled") {
        await fetch(`/api/admin/videos/${encodeURIComponent(rowId)}/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({ uploadState: "cancelled" }),
        });
        setTransferState("idle");
        setTransferMessage("");
        await loadVideos();
        return;
      }

      setTransferState("syncing");
      setTransferMessage("Transfer complete! Verifying encoding status with Bunny Stream...");
      await fetch(`/api/admin/videos/${encodeURIComponent(rowId)}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ uploadState: "uploaded" }),
      });

      setStatusSuccess(
        replaceTarget
          ? `Replacement uploaded! Wait for status to turn "Ready", preview it, then click "Activate Replacement". Existing live video remains active until then.`
          : `Video uploaded directly to Bunny Stream! Transcoding has started.`,
      );
      setSelectedFile(null);
      setVideoTitle("");
      setDescription("");
      setReplaceTarget(null);
      setResumeHint("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setTransferState("idle");
      setTransferMessage("");
      setProgress({ bytesUploaded: 0, bytesTotal: 0, percentage: 0, speedBytesPerSec: 0 });
      await loadVideos();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transfer failed.";
      setTransferState("paused");
      setStatusError(`${msg} You can click Resume Transfer or Cancel.`);
      await fetch(`/api/admin/videos/${encodeURIComponent(rowId)}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ uploadState: "failed", errorMessage: msg }),
      }).catch(() => {});
    }
  };

  const handlePause = () => {
    activeTaskRef.current?.pause();
  };

  const handleResume = async () => {
    if (activeTaskRef.current) {
      setTransferState("uploading");
      await activeTaskRef.current.start().catch((err) => {
        setStatusError(err instanceof Error ? err.message : "Resume failed.");
      });
    } else {
      await runUpload();
    }
  };

  const handleCancel = async () => {
    activeTaskRef.current?.cancel();
    if (activeUploadRowIdRef.current) {
      await fetch(`/api/admin/videos/${encodeURIComponent(activeUploadRowIdRef.current)}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ uploadState: "cancelled" }),
      }).catch(() => {});
    }
    activeTaskRef.current = null;
    activeUploadRowIdRef.current = null;
    setTransferState("idle");
    setTransferMessage("");
    setProgress({ bytesUploaded: 0, bytesTotal: 0, percentage: 0, speedBytesPerSec: 0 });
    await loadVideos();
  };

  const handleSyncRow = async (row: AdminVideoRow) => {
    setBusyId(row.id);
    setStatusError("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(row.id)}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ uploadState: "sync" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setStatusError(data.error || "Sync failed.");
      else await loadVideos();
    } finally {
      setBusyId(null);
    }
  };

  const handleCommitReplacement = async (row: AdminVideoRow) => {
    setBusyId(row.id);
    setStatusError("");
    setStatusSuccess("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(row.id)}/commit-replace`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setStatusError(data.error || "Failed to activate replacement.");
      else {
        setStatusSuccess("Replacement video is now live for students and the old Bunny video asset has been deleted.");
        await loadVideos();
      }
    } finally {
      setBusyId(null);
    }
  };

  const togglePublish = async (row: AdminVideoRow) => {
    setBusyId(row.id);
    setStatusError("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ isPublished: !row.is_published }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setStatusError(data.error || "Update failed.");
      else await loadVideos();
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (row: AdminVideoRow) => {
    setBusyId(row.id);
    setStatusError("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(row.id)}`, {
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        error?: string;
        playback?: { embedUrl: string | null; protection: { drmSupportedNote: string } };
      };
      if (!res.ok || !data.playback) {
        setStatusError(data.error || "Could not load video preview.");
        return;
      }
      setPreviewData({
        title: row.video_title,
        embedUrl: data.playback.embedUrl,
        note: data.playback.protection.drmSupportedNote,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setStatusError("");
    setStatusSuccess("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setStatusError(data.error || "Delete failed.");
      else {
        setConfirmDeleteId(null);
        setStatusSuccess("Video removed from Bunny Stream and database.");
        await loadVideos();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setBusyId(editingRow.id);
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(editingRow.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          videoTitle: editTitle.trim(),
          description: editDesc.trim() || null,
          displayOrder: Number(editOrder || 1) || 1,
        }),
      });
      if (res.ok) {
        setEditingRow(null);
        setStatusSuccess("Video details updated in PostgreSQL and Bunny Stream.");
        await loadVideos();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRelink = async () => {
    if (!editingRow || !linkVideoId.trim()) return;
    setBusyId(editingRow.id);
    setLinkMessage("");
    try {
      const res = await fetch(`/api/admin/videos/${encodeURIComponent(editingRow.id)}/relink`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ videoId: linkVideoId.trim() }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) {
        setLinkMessage(data.error || "Could not link the video.");
        return;
      }
      setEditingRow(null);
      setStatusSuccess("Verified Bunny video linked successfully.");
      await loadVideos();
    } catch {
      setLinkMessage("Could not reach the server. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const moduleLookup = useMemo(() => new Map(modules.map((m) => [m.id, m])), [modules]);
  const lessonLookup = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  return (
    <div className="min-h-screen bg-[#f9f6f0] px-4 py-8 text-[#1c1f1c] sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dfd7c9] pb-5">
          <div>
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6c685f] hover:text-[#9c5a3c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Student Portal
            </Link>
            <h1 className="mt-2 font-serif text-3xl text-[#172821]">
              Bunny Stream Video Infrastructure
            </h1>
            <p className="mt-1 text-xs text-[#646159]">
              Direct resumable TUS uploads for multi-GB course videos · Adaptive HLS CDN · Tokenized playback.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Link
              href="/admin/resources"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7c9] bg-white px-3 py-1.5 font-medium text-[#172821] hover:border-[#9c5a3c]"
            >
              Manage Course PDFs →
            </Link>
            <div className="flex items-center gap-1.5 text-[#2b5141]">
              <ShieldCheck className="h-4 w-4" />
              <span>Direct TUS · Zero Vercel Buffering</span>
            </div>
          </div>
        </div>

        {/* Bunny Environment Config Checklist */}
        {payload?.bunnyStatus && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd7c9] bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#172821]">Bunny Integration Status:</span>
              {[
                { label: "Library ID", ok: payload.bunnyStatus.hasLibraryId },
                { label: "Stream API Key", ok: payload.bunnyStatus.hasApiKey },
                { label: "Embed Token Key", ok: payload.bunnyStatus.hasTokenKey },
                { label: "CDN Hostname", ok: payload.bunnyStatus.hasCdnHostname },
                { label: "Webhook Secret", ok: payload.bunnyStatus.hasWebhookSecret },
              ].map((item) => (
                <span
                  key={item.label}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    item.ok ? "bg-[#e2efe7] text-[#1d4432]" : "bg-[#f6ece4] text-[#9c5a3c]"
                  }`}
                >
                  {item.ok ? "✓" : "○"} {item.label}
                </span>
              ))}
            </div>
            {payload.bunnyStatus.libraryId && (
              <span className="font-mono text-[11px] text-[#646159]">
                Library #{payload.bunnyStatus.libraryId}
              </span>
            )}
          </div>
        )}

        {statusError && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {statusError}
          </div>
        )}
        {statusSuccess && (
          <div className="flex items-center gap-2 rounded-lg border border-[#2b5141]/30 bg-[#eaf2ed] px-4 py-3 text-xs text-[#172821]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2b5141]" />
            <span>{statusSuccess}</span>
          </div>
        )}

        {authNeeded ? (
          <form
            onSubmit={unlockWithToken}
            className="mx-auto max-w-lg space-y-4 rounded-xl border border-[#dfd7c9] bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-2.5 text-[#172821]">
              <Lock className="h-5 w-5 text-[#9c5a3c]" />
              <h2 className="font-serif text-xl">Administrator Access Required</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#646159]">
              Sign in as an administrator account (<code className="rounded bg-[#f4efe5] px-1">aka4tushar@gmail.com</code>) or enter{" "}
              <code className="rounded bg-[#f4efe5] px-1">ADMIN_ACCESS_TOKEN</code>.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter ADMIN_ACCESS_TOKEN"
                className="h-10 flex-1 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 text-xs outline-none focus:border-[#9c5a3c]"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#244336] px-5 text-xs font-medium text-white"
              >
                Unlock
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Upload / Replace Panel */}
            <section className="lg:col-span-5 rounded-xl border border-[#dfd7c9] bg-white p-5 sm:p-6 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl text-[#172821]">
                    {replaceTarget ? "Safe Replace Video" : "Upload Lesson Video"}
                  </h2>
                  <p className="mt-1 text-xs text-[#646159]">
                    {replaceTarget
                      ? `Replacing "${replaceTarget.video_title}". The existing video stays live until the new video is ready and activated.`
                      : "Chunked 5 MB resumable TUS transfer directly to Bunny Stream."}
                  </p>
                </div>
                {replaceTarget && (
                  <button
                    type="button"
                    onClick={() => setReplaceTarget(null)}
                    className="rounded-md border border-[#dfd7c9] px-2 py-1 text-[11px] hover:border-red-400"
                  >
                    Cancel Replace
                  </button>
                )}
              </div>

              <div className="mt-5 space-y-4 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-[#303530]">Course</label>
                  <select
                    value={courseId}
                    disabled={Boolean(replaceTarget)}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none"
                  >
                    {(payload?.courses.length ? payload.courses : [{ id: "recorded-bhakti-foundation", title: "108 Harmonium Course" }]).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Module</label>
                    <select
                      value={moduleId}
                      disabled={Boolean(replaceTarget)}
                      onChange={(e) => {
                        const nextMod = e.target.value;
                        setModuleId(nextMod);
                        const firstLesson = lessons.find((l) => l.module_id === nextMod);
                        if (firstLesson) setLessonId(firstLesson.id);
                      }}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none"
                    >
                      {modules.map((m) => (
                        <option key={m.id} value={m.id}>
                          Module {m.module_number}: {m.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Lesson</label>
                    <select
                      value={lessonId}
                      disabled={Boolean(replaceTarget)}
                      onChange={(e) => setLessonId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none"
                    >
                      {lessonsInSelectedModule.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.lesson_number} {l.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-[#303530]">Video Title</label>
                    <input
                      type="text"
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                      placeholder="e.g. Lesson 1.1 – Welcome to Just Prem"
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Order</label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-[#303530]">Description (Optional)</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Instructor notes or video overview..."
                    className="w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] p-3 outline-none focus:border-[#9c5a3c]"
                  />
                </div>

                {/* Drag-and-Drop Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    handleFileChosen(e.dataTransfer.files?.[0] ?? null);
                  }}
                  onClick={() => transferState === "idle" && fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${
                    dragActive
                      ? "border-[#9c5a3c] bg-[#f7efe6]"
                      : "border-[#d8cfbe] bg-[#fcfaf5] hover:border-[#9c5a3c]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.m4v,.webm,.mkv"
                    className="hidden"
                    onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
                  />
                  <Film className="mx-auto h-6 w-6 text-[#9c5a3c]" />
                  {selectedFile ? (
                    <div className="mt-2">
                      <p className="font-medium text-[#172821]">{selectedFile.name}</p>
                      <p className="text-[11px] text-[#646159]">
                        {formatBytes(selectedFile.size)} · Ready for chunked TUS transfer
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="font-medium text-[#172821]">Drop master video here or click to browse</p>
                      <p className="text-[11px] text-[#646159]">
                        MP4, MOV, MKV, WEBM · Multi-GB resumable uploads supported
                      </p>
                    </div>
                  )}
                </div>

                {resumeHint && (
                  <p className="rounded-lg border border-[#9c5a3c]/40 bg-[#f7efe6] px-3 py-2 text-[11px] text-[#7a4126]">
                    {resumeHint}
                  </p>
                )}

                {!replaceTarget && (
                  <label className="flex items-center gap-2 text-xs text-[#303530]">
                    <input
                      type="checkbox"
                      checked={autoPublishWhenReady}
                      onChange={(e) => setAutoPublishWhenReady(e.target.checked)}
                      className="h-4 w-4 accent-[#244336]"
                    />
                    Automatically publish to students once Bunny finishes encoding
                  </label>
                )}

                {/* Progress & Resumable Controls */}
                {transferState !== "idle" && (
                  <div className="space-y-2 rounded-lg border border-[#e4ddd0] bg-[#fcfaf5] p-3.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#172821]">
                        {progress.percentage.toFixed(1)}% · {formatBytes(progress.bytesUploaded)} /{" "}
                        {formatBytes(progress.bytesTotal)}
                      </span>
                      {progress.speedBytesPerSec > 0 && (
                        <span className="text-[#646159]">{formatBytes(progress.speedBytesPerSec)}/s</span>
                      )}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe9dc]">
                      <div
                        className="h-full bg-[#244336] transition-all"
                        style={{ width: `${Math.min(100, progress.percentage)}%` }}
                      />
                    </div>
                    {transferMessage && <p className="text-[11px] text-[#646159]">{transferMessage}</p>}
                    <div className="flex items-center gap-2 pt-1">
                      {transferState === "uploading" ? (
                        <button
                          type="button"
                          onClick={handlePause}
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium"
                        >
                          <Pause className="h-3 w-3" /> Pause
                        </button>
                      ) : transferState === "paused" ? (
                        <button
                          type="button"
                          onClick={() => void handleResume()}
                          className="inline-flex h-7 items-center gap-1 rounded bg-[#244336] px-3 text-[11px] font-medium text-white"
                        >
                          <Play className="h-3 w-3" /> Resume Transfer
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleCancel()}
                        className="inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-white px-2.5 text-[11px] text-red-700"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!selectedFile || transferState !== "idle" || !payload?.bunnyStatus.configured}
                  onClick={() => void runUpload()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#244336] px-4 text-xs font-medium uppercase tracking-[0.14em] text-white transition hover:opacity-92 disabled:opacity-50"
                >
                  <UploadCloud className="h-4 w-4" />
                  {replaceTarget ? "Upload Replacement Video" : "Start Direct Bunny Upload"}
                </button>
                {!payload?.bunnyStatus.configured && (
                  <p className="text-[11px] text-[#9c5a3c]">
                    Add <code className="rounded bg-[#f7efe6] px-1">BUNNY_STREAM_LIBRARY_ID</code> and{" "}
                    <code className="rounded bg-[#f7efe6] px-1">BUNNY_STREAM_API_KEY</code> to enable uploads.
                  </p>
                )}
              </div>
            </section>

            {/* Managed Video Library */}
            <section className="lg:col-span-7 rounded-xl border border-[#dfd7c9] bg-white p-5 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl text-[#172821]">
                    Lesson Video Library ({payload?.pagination.total ?? 0})
                  </h2>
                  <p className="text-xs text-[#646159]">
                    Only <span className="font-medium text-[#1d4432]">Ready + Published</span> videos stream in the student player.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadVideos()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 text-xs font-medium text-[#172821] hover:border-[#9c5a3c]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-3 text-xs">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#767268]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, file, GUID..."
                    className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] pl-8 pr-3 outline-none focus:border-[#9c5a3c]"
                  />
                </div>
                <select
                  value={filterModuleId}
                  onChange={(e) => {
                    setFilterModuleId(e.target.value);
                    setFilterLessonId("");
                  }}
                  className="h-9 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-2.5 outline-none"
                >
                  <option value="">All Modules</option>
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      Module {m.module_number}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-9 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-2.5 outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="ready">Ready</option>
                  <option value="processing">Processing</option>
                  <option value="uploading">Uploading</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <div className="mt-5 space-y-3">
                {loading && !payload ? (
                  <p className="py-8 text-center text-xs text-[#646159]">Loading video metadata...</p>
                ) : (payload?.videos.length ?? 0) === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#dfd7c9] bg-[#fcfaf5] p-8 text-center">
                    <Film className="mx-auto h-7 w-7 text-[#8e897f]" />
                    <p className="mt-2 text-sm font-medium text-[#172821]">No Bunny Stream videos registered yet</p>
                    <p className="mt-1 text-xs text-[#646159]">
                      Upload Chapter 1–4 or any lesson video from the panel on the left.
                    </p>
                  </div>
                ) : (
                  payload?.videos.map((row) => {
                    const mod = moduleLookup.get(row.module_id);
                    const les = lessonLookup.get(row.lesson_id);

                    return (
                      <div
                        key={row.id}
                        className="rounded-xl border border-[#e4ddd0] bg-[#fcfaf5] p-4 text-xs transition hover:border-[#c99b7c]"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row">
                          <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-lg border border-[#dfd7c9] bg-[#16211c]">
                            {row.thumbnail_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={row.thumbnail_url}
                                alt={row.video_title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-white/40">
                                <Film className="h-6 w-6" />
                              </div>
                            )}
                            {row.video_duration_seconds ? (
                              <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-mono text-white">
                                {formatDuration(row.video_duration_seconds)}
                              </span>
                            ) : null}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-serif text-base text-[#172821]">{row.video_title}</p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                                  row.processing_status === "ready"
                                    ? "bg-[#e2efe7] text-[#1d4432]"
                                    : row.processing_status === "failed"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-[#f6ece4] text-[#9c5a3c]"
                                }`}
                              >
                                {row.processing_status}
                                {row.processing_status === "processing" ? ` (${row.encode_progress}%)` : ""}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  row.is_published
                                    ? "bg-[#244336] text-white"
                                    : "bg-[#eee7da] text-[#6d675c]"
                                }`}
                              >
                                {row.is_published ? "Published" : "Draft"}
                              </span>
                            </div>

                            <p className="mt-1 text-[11px] font-medium text-[#9c5a3c]">
                              Module {mod?.module_number || row.module_id} · Lesson {les?.lesson_number || row.lesson_id}:{" "}
                              {les?.title || ""}
                            </p>

                            {row.description && (
                              <p className="mt-1 text-xs text-[#57544d]">{row.description}</p>
                            )}

                            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#736f67]">
                              <span>{row.original_file_name}</span>
                              <span>{formatBytes(row.video_size_bytes)}</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" /> {formatDuration(row.video_duration_seconds)}
                              </span>
                              <code className="rounded bg-[#efe9dc] px-1">GUID: {row.bunny_video_id}</code>
                            </p>

                            {row.error_message && (
                              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-red-700">
                                <AlertTriangle className="h-3.5 w-3.5" /> {row.error_message}
                              </p>
                            )}
                          </div>
                        </div>

                        {row.replaces_video_id && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#9c5a3c]/40 bg-[#f7efe6] px-3 py-2 text-[11px]">
                            <span className="text-[#7a4126]">
                              Staged Replacement: original lesson video remains live until you activate this replacement.
                            </span>
                            <button
                              type="button"
                              disabled={row.processing_status !== "ready" || busyId === row.id}
                              onClick={() => void handleCommitReplacement(row)}
                              className="rounded bg-[#244336] px-3 py-1 font-medium text-white disabled:opacity-50"
                            >
                              Activate Replacement &amp; Delete Old
                            </button>
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#ece5d8] pt-3">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void handlePreview(row)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium hover:border-[#9c5a3c]"
                          >
                            <Play className="h-3 w-3 text-[#9c5a3c]" />
                            Preview
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void handleSyncRow(row)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium hover:border-[#9c5a3c]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Sync Status
                          </button>

                          {!row.replaces_video_id && (
                            <button
                              type="button"
                              disabled={busyId === row.id || (!row.is_published && row.processing_status !== "ready")}
                              onClick={() => void togglePublish(row)}
                              className="inline-flex h-7 items-center rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium hover:border-[#244336] disabled:opacity-50"
                            >
                              {row.is_published ? "Unpublish" : "Publish"}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => {
                              setEditingRow(row);
                              setLinkVideoId("");
                              setLinkMessage("");
                              setEditTitle(row.video_title);
                              setEditDesc(row.description || "");
                              setEditOrder(String(row.display_order || 1));
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium hover:border-[#9c5a3c]"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>

                          {!row.replaces_video_id && (
                            <button
                              type="button"
                              disabled={busyId === row.id || transferState !== "idle"}
                              onClick={() => {
                                setReplaceTarget(row);
                                setCourseId(row.course_id);
                                setModuleId(row.module_id);
                                setLessonId(row.lesson_id);
                                setVideoTitle(row.video_title);
                                setDescription(row.description || "");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium hover:border-[#9c5a3c]"
                            >
                              Replace Video
                            </button>
                          )}

                          {confirmDeleteId === row.id ? (
                            <div className="ml-auto flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => void handleDelete(row.id)}
                                className="inline-flex h-7 items-center rounded bg-red-700 px-2.5 text-[11px] font-medium text-white"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex h-7 items-center rounded border border-[#dfd7c9] bg-white px-2 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              className="ml-auto inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-white px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingRow(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-xl border border-[#dfd7c9] bg-white p-6 text-xs shadow-xl"
          >
            <h3 className="font-serif text-xl text-[#172821]">Edit Video Metadata</h3>
            <div>
              <label className="mb-1 block font-medium">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Display Order</label>
              <input
                type="number"
                min={1}
                max={999}
                value={editOrder}
                onChange={(e) => setEditOrder(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Description</label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] p-3"
              />
            </div>
            <div className="space-y-2 border-t border-[#dfd7c9] pt-3">
              <label htmlFor="link-bunny-id" className="block font-medium">Link an existing Bunny video</label>
              <p className="text-[#6c685f]">Enter a ready video GUID from the configured Bunny library. This changes this lesson's video link.</p>
              <input
                id="link-bunny-id"
                value={linkVideoId}
                onChange={(e) => setLinkVideoId(e.target.value)}
                placeholder="Bunny video GUID"
                className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3"
              />
              <button type="button" disabled={!linkVideoId.trim() || busyId === editingRow.id} onClick={handleRelink}
                className="h-9 rounded-lg border border-[#dfd7c9] px-4 disabled:opacity-50">
                Verify and link video
              </button>
              {linkMessage && <p role="alert" className="text-red-700">{linkMessage}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="h-9 rounded-lg border border-[#dfd7c9] px-4"
              >
                Cancel
              </button>
              <button type="submit" className="h-9 rounded-lg bg-[#244336] px-4 font-medium text-white">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setPreviewData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-xl border border-[#dfd7c9] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#dfd7c9] px-5 py-3">
              <div>
                <p className="font-serif text-lg text-[#172821]">{previewData.title}</p>
                <p className="text-[11px] text-[#646159]">{previewData.note}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="rounded border border-[#dfd7c9] p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              {previewData.embedUrl ? (
                <iframe
                  src={previewData.embedUrl}
                  title={previewData.title}
                  referrerPolicy={
                    typeof window !== "undefined" &&
                    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
                      ? "no-referrer"
                      : "strict-origin-when-cross-origin"
                  }
                  allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-white/70">
                  Embed preview unavailable.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
