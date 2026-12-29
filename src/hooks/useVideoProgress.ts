"use client";

import { useCallback, useRef } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import type { PlayedRanges } from "@/lib/student/lessonOrder";

export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

type VideoState = { positionSeconds: number; durationSeconds: number; played: PlayedRanges };
const SAVE_EVERY_MS = 12_000;

/** Tells the server which parts were played. Only the server decides when a lesson is finished. */
export function useVideoProgress({
  courseId,
  onSaved,
}: {
  courseId: string;
  onSaved: (lessonId: string, result: { status: LessonProgressStatus; justFinished: boolean; nextOpen: boolean; loves?: number }) => void;
}) {
  const inFlight = useRef(new Set<string>());
  const lastSaved = useRef(new Map<string, number>());

  return useCallback(
    async (lessonId: string, video: VideoState, opts?: { force?: boolean; keepalive?: boolean }) => {
      const now = Date.now();
      if (!opts?.force && (inFlight.current.has(lessonId) || now - (lastSaved.current.get(lessonId) ?? 0) < SAVE_EVERY_MS)) return;
      inFlight.current.add(lessonId);
      lastSaved.current.set(lessonId, now);
      try {
        const res = await studentApiFetch(`/api/student/lessons/${encodeURIComponent(lessonId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: Boolean(opts?.keepalive),
          body: JSON.stringify({
            courseId,
            lastPositionSeconds: Math.floor(video.positionSeconds),
            durationSeconds: Math.floor(video.durationSeconds) || 0,
            played: video.played,
          }),
        });
        if (!res.ok) return;
        const { progress, justFinished, nextOpen, loves } = (await res.json()) as { progress: { status: LessonProgressStatus }; justFinished: boolean; nextOpen: boolean; loves?: number };
        onSaved(lessonId, { status: progress.status, justFinished, nextOpen, loves });
      } catch {
        // Never interrupt the video for a lost connection. The next report holds the same parts again.
      } finally {
        inFlight.current.delete(lessonId);
      }
    },
    [courseId, onSaved],
  );
}

/** What the browser really played, in whole seconds. */
export function readVideo(video: HTMLVideoElement): VideoState {
  const played: PlayedRanges = [];
  for (let index = 0; index < Math.min(video.played.length, 300); index += 1) {
    played.push([Math.floor(video.played.start(index)), Math.ceil(video.played.end(index))]);
  }
  return { positionSeconds: video.currentTime, durationSeconds: Number.isFinite(video.duration) ? video.duration : 0, played };
}
