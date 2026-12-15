"use client";

import { useCallback, useRef, useState } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";

export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

export function useVideoProgress(params: {
  courseId: string;
  onStatusUpdated?: (lessonId: string, status: LessonProgressStatus) => void;
}) {
  const { courseId, onStatusUpdated } = params;
  const [savingProgress, setSavingProgress] = useState(false);

  const inFlightMapRef = useRef<Set<string>>(new Set());
  const lastSavedTickRef = useRef<Record<string, { at: number; position: number }>>({});
  const latestPositionRef = useRef<Record<string, number>>({});

  const trackCurrentPosition = useCallback((lessonId: string, positionSeconds: number) => {
    if (positionSeconds > 0) {
      latestPositionRef.current[lessonId] = Math.floor(positionSeconds);
    }
  }, []);

  const saveProgress = useCallback(
    async (
      lessonId: string,
      opts: {
        status?: "in_progress" | "completed";
        positionSeconds?: number;
        watchSeconds?: number;
        force?: boolean;
        keepalive?: boolean;
      },
    ) => {
      const pos = Math.floor(
        opts.positionSeconds ?? latestPositionRef.current[lessonId] ?? 0,
      );
      if (pos > 0) latestPositionRef.current[lessonId] = pos;

      const last = lastSavedTickRef.current[lessonId];
      const now = Date.now();

      // Throttle routine ticks to >=12s apart unless explicit status/pause/force flush
      if (!opts.force && !opts.status && last && now - last.at < 12_000) {
        return;
      }

      // Coalesce concurrent saves for the same lesson unless forced completion/switch flush
      if (!opts.force && inFlightMapRef.current.has(lessonId)) {
        return;
      }

      inFlightMapRef.current.add(lessonId);
      if (opts.status) setSavingProgress(true);
      lastSavedTickRef.current[lessonId] = { at: now, position: pos };

      try {
        const res = await studentApiFetch(`/api/student/lessons/${encodeURIComponent(lessonId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: Boolean(opts.keepalive),
          body: JSON.stringify({
            courseId,
            status: opts.status,
            lastPositionSeconds: pos,
            watchSeconds: opts.watchSeconds,
          }),
        });
        if (res.ok && opts.status) {
          onStatusUpdated?.(lessonId, opts.status);
        } else if (res.ok && pos > 1) {
          onStatusUpdated?.(lessonId, "in_progress");
        }
      } catch {
        // Never interrupt video playback on transient network errors
      } finally {
        inFlightMapRef.current.delete(lessonId);
        if (opts.status) setSavingProgress(false);
      }
    },
    [courseId, onStatusUpdated],
  );

  const flushLessonProgress = useCallback(
    (lessonId: string, status?: LessonProgressStatus) => {
      const pos = latestPositionRef.current[lessonId] ?? 0;
      if (pos <= 1 && !status) return;
      void saveProgress(lessonId, {
        status: status === "not_started" ? undefined : status,
        positionSeconds: pos,
        watchSeconds: pos,
        force: true,
        keepalive: true,
      });
    },
    [saveProgress],
  );

  return {
    savingProgress,
    trackCurrentPosition,
    saveProgress,
    flushLessonProgress,
  };
}
