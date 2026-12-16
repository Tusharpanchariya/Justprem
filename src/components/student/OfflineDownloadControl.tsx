"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Download, HardDriveDownload, Loader2, X } from "lucide-react";
import { PortalButton } from "@/components/student/PortalUI";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  downloadOfflineVideo,
  formatBytes,
  getOfflineVideo,
} from "@/lib/student/offlineMediaStore";

type DownloadPayload = {
  url?: string;
  profileScope?: string;
  videoRecordId?: string;
  lessonId?: string;
  courseId?: string;
  title?: string;
  quality?: "360p";
  error?: string;
};

export function OfflineDownloadControl({
  courseId,
  lessonId,
  lessonNumber,
  videoRecordId,
  title,
}: {
  courseId: string;
  lessonId: string;
  lessonNumber: string;
  videoRecordId: string | null;
  title: string;
}) {
  const controllerRef = useRef<AbortController | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ bytes: number; total: number | null }>({ bytes: 0, total: null });
  const [message, setMessage] = useState("");

  const refreshSavedState = useCallback(async (scope: string) => {
    window.localStorage.setItem("jp-offline-owner-scope", scope);
    if (!videoRecordId) return;
    const item = await getOfflineVideo(scope, videoRecordId).catch(() => null);
    setIsSaved(Boolean(item));
  }, [videoRecordId]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    void studentApiFetch("/api/student/offline-downloads", { signal: controller.signal }, { ttlMs: 3_000 })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { profileScope?: string };
      })
      .then((payload) => {
        if (!cancelled && payload?.profileScope) void refreshSavedState(payload.profileScope);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      controller.abort();
      controllerRef.current?.abort();
    };
  }, [refreshSavedState]);

  const startDownload = async () => {
    if (!videoRecordId || busy) return;
    setMessage("");
    setBusy(true);
    setProgress({ bytes: 0, total: null });
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const response = await studentApiFetch(`/api/student/lessons/${encodeURIComponent(lessonId)}/offline-download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, videoRecordId }),
        cache: "no-store",
        signal: controller.signal,
      });
      const payload = (await response.json()) as DownloadPayload;
      if (!response.ok || !payload.url || !payload.profileScope || !payload.videoRecordId) {
        throw new Error(payload.error || "Could not prepare this lesson for offline use.");
      }

      await refreshSavedState(payload.profileScope);
      await downloadOfflineVideo({
        url: payload.url,
        profileScope: payload.profileScope,
        videoRecordId: payload.videoRecordId,
        courseId: payload.courseId || courseId,
        lessonId: payload.lessonId || lessonId,
        title: `${lessonNumber} ${payload.title || title}`,
        quality: payload.quality || "360p",
        signal: controller.signal,
        onProgress: setProgress,
      });
      setIsSaved(true);
      setMessage("Saved on this device. Find it in Offline Downloads.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setMessage("Download cancelled. Temporary files were removed.");
      } else if (error instanceof TypeError) {
        setMessage("Could not read the video from Bunny. Check that Pull Zone CORS allows this website and that MP4 fallback is enabled.");
      } else {
        setMessage(error instanceof Error ? error.message : "The offline download failed.");
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setBusy(false);
    }
  };

  if (!videoRecordId) return null;

  const percent = progress.total ? Math.min(100, Math.round((progress.bytes / progress.total) * 100)) : null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Offline lesson download">
      <div className="flex min-w-0 items-start gap-3">
        <HardDriveDownload className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jp-accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--jp-ink)]">Keep this class for offline viewing</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--jp-muted)]">Encrypted on this device · 360p · Uses your device storage</p>
          {busy && (
            <div className="mt-2 w-full max-w-sm">
              <div className="mb-1 flex justify-between text-[11px] text-[var(--jp-muted)]">
                <span>{percent === null ? `Downloaded ${formatBytes(progress.bytes)}` : `${percent}%`}</span>
                {progress.total !== null && <span>{formatBytes(progress.bytes)} / {formatBytes(progress.total)}</span>}
              </div>
              <progress className="h-1.5 w-full accent-[var(--jp-accent)]" max={progress.total || 1} value={progress.total ? progress.bytes : 0} aria-label="Offline video download progress" />
            </div>
          )}
          {message && <p role="status" className="mt-1.5 text-xs text-[var(--jp-muted)]">{message}</p>}
        </div>
      </div>
      {busy ? (
        <PortalButton variant="secondary" size="sm" className="w-full shrink-0 sm:w-auto" onClick={() => controllerRef.current?.abort()}>
          <X className="h-3.5 w-3.5" /> Cancel
        </PortalButton>
      ) : isSaved ? (
        <PortalButton variant="secondary" size="sm" className="w-full shrink-0 sm:w-auto" disabled>
          <Check className="h-3.5 w-3.5" /> Saved
        </PortalButton>
      ) : (
        <PortalButton variant="secondary" size="sm" className="w-full shrink-0 sm:w-auto" onClick={() => void startDownload()}>
          <Download className="h-3.5 w-3.5" /> Save offline
        </PortalButton>
      )}
      {busy && <Loader2 className="sr-only animate-spin" aria-label="Download in progress" />}
    </section>
  );
}
