"use client";

import { useCallback, useRef } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { mergeRanges, type PlayedRanges } from "@/lib/student/lessonOrder";

export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

type VideoState = { positionSeconds: number; durationSeconds: number; played: PlayedRanges };
export type Saved = { status: LessonProgressStatus; justFinished: boolean; nextOpen: boolean; missingFrom?: number | null; loves?: number };
const SAVE_EVERY_MS = 12_000;

/** Tells the server which parts were played. Only the server decides when a lesson is finished. */
export function useVideoProgress({
  courseId,
  onSaved,
}: {
  courseId: string;
  onSaved: (lessonId: string, result: Saved) => void;
}) {
  const inFlight = useRef(new Set<string>());
  const lastSaved = useRef(new Map<string, number>());
  /** One report after the other, so a slow old one never overwrites the end of the video. */
  const lastReport = useRef<Promise<unknown>>(Promise.resolve());

  /** True once the server has this report. */
  return useCallback(
    async (lessonId: string, video: VideoState, opts?: { force?: boolean; keepalive?: boolean }): Promise<boolean> => {
      const now = Date.now();
      if (!opts?.force && (inFlight.current.has(lessonId) || now - (lastSaved.current.get(lessonId) ?? 0) < SAVE_EVERY_MS)) return false;
      inFlight.current.add(lessonId);
      lastSaved.current.set(lessonId, now);
      const before = lastReport.current;
      let done = () => {};
      lastReport.current = new Promise<void>((resolve) => { done = resolve; });
      try {
        if (!opts?.keepalive) await before;
        const res = await studentApiFetch(`/api/student/lessons/${encodeURIComponent(lessonId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: Boolean(opts?.keepalive),
          // A hanging request must not hold back the reports after it.
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            courseId,
            lastPositionSeconds: Math.floor(video.positionSeconds),
            durationSeconds: Math.floor(video.durationSeconds) || 0,
            played: video.played,
          }),
        });
        if (!res.ok) return false;
        const { progress, ...result } = (await res.json()) as Omit<Saved, "status"> & { progress: { status: LessonProgressStatus } };
        onSaved(lessonId, { ...result, status: progress.status });
        return true;
      } catch {
        // Never interrupt the video for a lost connection. The next report holds the same parts again.
        return false;
      } finally {
        done();
        inFlight.current.delete(lessonId);
      }
    },
    [courseId, onSaved],
  );
}

/** The browser forgets what it played when a broken video is loaded again, so it is kept here. */
const keptPlayed = new WeakMap<HTMLVideoElement, PlayedRanges>();

/** What the browser really played, in whole seconds. */
export function readVideo(video: HTMLVideoElement): VideoState {
  let played: PlayedRanges = [...(keptPlayed.get(video) ?? [])];
  for (let index = 0; index < Math.min(video.played.length, 300); index += 1) {
    played.push([Math.floor(video.played.start(index)), Math.ceil(video.played.end(index))]);
  }
  played = mergeRanges(played).slice(0, 300);
  keptPlayed.set(video, played);
  return { positionSeconds: video.currentTime, durationSeconds: Number.isFinite(video.duration) ? video.duration : 0, played };
}
