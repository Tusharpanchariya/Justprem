"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, HardDriveDownload, Play, Trash2, X } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";
import {
  cleanupOfflinePlaybackTemps,
  createOfflinePlayback,
  deleteOfflineVideo,
  formatBytes,
  getOfflineVideos,
  type OfflineVideo,
} from "@/lib/student/offlineMediaStore";

type OfflinePayload = { profileScope?: string; studentName?: string; error?: string };
type ActivePlayback = { item: OfflineVideo; url: string; release: () => Promise<void> };

export function OfflineDownloadsClient() {
  const router = useRouter();
  const activePlaybackRef = useRef<ActivePlayback | null>(null);
  const [studentName, setStudentName] = useState("Student");
  const [videos, setVideos] = useState<OfflineVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [playback, setPlayback] = useState<ActivePlayback | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadVideos = useCallback(async (scope: string) => {
    const items = await getOfflineVideos(scope);
    setVideos(items);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await studentApiFetch("/api/student/offline-downloads", { signal }, { ttlMs: 3_000 });
      if (response.status === 401) {
        router.push("/auth/login?next=/student/offline-downloads");
        return;
      }
      const payload = (await response.json()) as OfflinePayload;
      if (!response.ok || !payload.profileScope) throw new Error(payload.error || "Could not load your offline library.");
      setStudentName(payload.studentName || "Student");
      window.localStorage.setItem("jp-offline-owner-scope", payload.profileScope);
      await cleanupOfflinePlaybackTemps().catch(() => {});
      await loadVideos(payload.profileScope);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError(cause instanceof Error ? cause.message : "Could not open the offline library.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [loadVideos, router]);

  useEffect(() => {
    // Hydrate the same-device encrypted library after identity is verified online.
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => () => {
    if (activePlaybackRef.current) void activePlaybackRef.current.release();
  }, []);

  const stopPlayback = async () => {
    const active = activePlaybackRef.current;
    activePlaybackRef.current = null;
    setPlayback(null);
    if (active) await active.release();
  };

  const playVideo = async (item: OfflineVideo) => {
    setError("");
    setNotice("");
    setBusyId(item.id);
    await stopPlayback();
    try {
      const prepared = await createOfflinePlayback(item);
      const active = { item, ...prepared };
      activePlaybackRef.current = active;
      setPlayback(active);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare this video for offline playback.");
    } finally {
      setBusyId(null);
    }
  };

  const removeVideo = async (item: OfflineVideo) => {
    if (!window.confirm(`Remove “${item.title}” from this device?`)) return;
    setError("");
    setNotice("");
    if (activePlaybackRef.current?.item.id === item.id) await stopPlayback();
    setBusyId(item.id);
    try {
      await deleteOfflineVideo(item);
      setVideos((previous) => previous.filter((video) => video.id !== item.id));
      setNotice("Offline lesson removed from this device.");
    } catch {
      setError("Could not remove this lesson from device storage.");
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));

  return (
    <StudentShell studentName={studentName} pageContext="Offline Downloads" headerSubtitle="Lessons saved on this device">
      <div className="mx-auto max-w-5xl space-y-7">
        <PortalPageHeading
          eyebrow="Your Account · This Device"
          title="Offline downloads"
          description="Watch saved course classes without an internet connection. These encrypted copies stay in this browser on this device."
          actions={
            <a className="jp-button jp-button--secondary jp-button--sm" href="/offline-library.html">
              <HardDriveDownload className="h-4 w-4" /> Offline library
            </a>
          }
        />

        <PortalBanner tone="warning">
          Downloads are stored in this device’s browser, not in Supabase. Clearing browser data or removing this browser may erase them. Sign in while online to refresh your profile access.
        </PortalBanner>
        {error && <PortalBanner tone="danger">{error}</PortalBanner>}
        {notice && <PortalBanner tone="success">{notice}</PortalBanner>}

        {playback && (
          <PortalSurface as="section" className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--jp-border)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-copper-ink)]">Offline playback · 360p</p>
                <h2 className="mt-1 truncate font-serif text-lg text-[var(--jp-ink)]">{playback.item.title}</h2>
              </div>
              <PortalButton variant="secondary" size="sm" onClick={() => void stopPlayback()}>
                <X className="h-3.5 w-3.5" /> Close
              </PortalButton>
            </div>
            <video
              key={playback.item.id}
              src={playback.url}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="aspect-video w-full bg-black"
              onEnded={() => void stopPlayback()}
            />
          </PortalSurface>
        )}

        {loading ? (
          <PortalLoadingSkeleton rows={3} />
        ) : videos.length === 0 ? (
          <PortalEmptyState
            icon={<Download className="h-5 w-5" />}
            title="No classes saved yet"
            description="Open an enrolled lesson while online and choose Save offline. Your saved classes will appear here."
            action={<a className="jp-button jp-button--primary" href="/student">Browse course lessons</a>}
          />
        ) : (
          <PortalSurface as="section" aria-label="Saved offline lessons" className="divide-y divide-[var(--jp-border)] overflow-hidden">
            {videos.map((item) => (
              <article key={item.id} className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--jp-surface-soft)] text-[var(--jp-accent)]">
                    <HardDriveDownload className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-serif text-lg text-[var(--jp-ink)]">{item.title}</h2>
                    <p className="mt-1 text-xs text-[var(--jp-muted)]">
                      {formatBytes(item.bytes)} · {item.quality} · Saved {formatDate(item.storedAt)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--jp-muted)]">Encrypted device copy</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <PortalButton variant="primary" size="sm" disabled={busyId === item.id} onClick={() => void playVideo(item)}>
                    <Play className="h-3.5 w-3.5 fill-current" /> {busyId === item.id ? "Preparing…" : "Watch offline"}
                  </PortalButton>
                  <PortalButton variant="secondary" size="sm" disabled={busyId === item.id} onClick={() => void removeVideo(item)} aria-label={`Remove ${item.title}`}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </PortalButton>
                </div>
              </article>
            ))}
          </PortalSurface>
        )}

        <p className="text-xs leading-relaxed text-[var(--jp-muted)]">
          Device encryption protects saved files at rest in browser storage. Playback needs temporary free space to prepare the video, and the browser may clear site storage if your device runs low.
        </p>
      </div>
    </StudentShell>
  );
}
