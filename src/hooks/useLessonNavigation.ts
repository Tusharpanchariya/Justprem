"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { shouldPreloadNextLesson } from "@/lib/video/playerLifecycle";

export type SwitchLessonPayload = {
  module: { id: string; module_number: string; title: string } | null;
  lesson: {
    id: string;
    lesson_number: string;
    title: string;
    description: string;
    lesson_type: string;
    content_markdown: string;
    practice_instructions: string;
    duration_seconds: number;
    screenshot_policy: string;
  };
  progress: {
    status: "not_started" | "in_progress" | "completed";
    watch_seconds: number;
    last_position_seconds: number;
  };
  playback: {
    mode: "bunny_signed" | "bunny_embed" | "preview_video" | "unconfigured";
    embedUrl: string | null;
    directVideoUrl: string | null;
    thumbnailUrl?: string | null;
    expiresAt: string | null;
    drmMode?: "none" | "basic" | "enterprise_mediacage";
    protection: { tokenAuthEnabled: boolean; drmSupportedNote: string };
  };
  lessonVideos: Array<{
    id: string;
    video_title: string;
    description: string | null;
    duration_seconds: number | null;
    thumbnail_url: string | null;
  }>;
  lessonResources: Array<{
    id: string;
    title: string;
    resource_kind: string;
    resource_type?: string;
    description?: string | null;
    file_name: string;
    file_size_bytes: number;
  }>;
  moduleResources: Array<{
    id: string;
    title: string;
    resource_kind: string;
    resource_type?: string;
    description?: string | null;
    file_name: string;
    file_size_bytes: number;
  }>;
  quizzes: Array<{ id: string; title: string; scope: string }>;
  /** The short quiz after the video. `toDo` keeps the next lesson closed until it is answered. */
  lessonQuiz: { id: string; questionCount: number; toDo: boolean } | null;
  navigation: {
    previous: { id: string; lesson_number: string; title: string } | null;
    next: { id: string; lesson_number: string; title: string; open: boolean } | null;
  };
};

type CachedEntry = {
  payload: SwitchLessonPayload;
  cachedAt: number;
};

const MAX_CACHE_ENTRIES = 4;
const TOKEN_REFRESH_BUFFER_MS = 90_000;

export function useLessonNavigation(params: {
  courseId: string;
  initialPayload: SwitchLessonPayload;
  onBeforeSwitch?: (leavingLessonId: string) => void;
}) {
  const { courseId, initialPayload, onBeforeSwitch } = params;

  const [current, setCurrent] = useState<SwitchLessonPayload>(initialPayload);
  const [switchingToId, setSwitchingToId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, CachedEntry>>(new Map());
  const activeAbortRef = useRef<AbortController | null>(null);
  const preloadInFlightRef = useRef<Set<string>>(new Set());
  const currentLessonIdRef = useRef<string>(initialPayload.lesson.id);

  useEffect(() => {
    if (!cacheRef.current.has(initialPayload.lesson.id)) {
      cacheRef.current.set(initialPayload.lesson.id, {
        payload: initialPayload,
        cachedAt: Date.now(),
      });
    }
  }, [initialPayload]);

  useEffect(() => {
    currentLessonIdRef.current = current.lesson.id;
  }, [current.lesson.id]);

  const isEntryFresh = useCallback((entry: CachedEntry | undefined): boolean => {
    if (!entry) return false;
    const expiresAt = entry.payload.playback.expiresAt;
    if (expiresAt) {
      const expiryMs = new Date(expiresAt).getTime();
      if (Number.isFinite(expiryMs) && Date.now() > expiryMs - TOKEN_REFRESH_BUFFER_MS) {
        return false;
      }
    }
    return Date.now() - entry.cachedAt < 5 * 60 * 1000;
  }, []);

  const putCache = useCallback((lessonId: string, payload: SwitchLessonPayload) => {
    const map = cacheRef.current;
    if (map.has(lessonId)) map.delete(lessonId);
    map.set(lessonId, { payload, cachedAt: Date.now() });
    while (map.size > MAX_CACHE_ENTRIES) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) map.delete(oldestKey);
      else break;
    }
  }, []);

  const invalidateCachedLesson = useCallback((lessonId: string) => {
    cacheRef.current.delete(lessonId);
  }, []);

  const fetchLessonSwitch = useCallback(
    async (lessonId: string, signal?: AbortSignal): Promise<SwitchLessonPayload> => {
      const res = await fetch(
        `/api/student/lessons/${encodeURIComponent(lessonId)}/switch?courseId=${encodeURIComponent(courseId)}`,
        { signal, cache: "no-store" },
      );
      const data = (await res.json()) as SwitchLessonPayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Failed to load lesson (${res.status})`);
      }
      return data;
    },
    [courseId],
  );

  const switchLesson = useCallback(
    async (targetLessonId: string, opts?: { pushHistory?: boolean }) => {
      const pushHistory = opts?.pushHistory ?? true;
      const leavingId = currentLessonIdRef.current;
      if (targetLessonId === leavingId && !switchError) return;

      onBeforeSwitch?.(leavingId);
      setSwitchError(null);

      if (pushHistory && typeof window !== "undefined") {
        const nextUrl = `/student/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(targetLessonId)}`;
        if (window.location.pathname !== nextUrl) {
          window.history.pushState({ lessonId: targetLessonId }, "", nextUrl);
        }
      }

      // Check fresh in-memory cache first for instantaneous (<5ms) switch
      const cached = cacheRef.current.get(targetLessonId);
      if (cached && isEntryFresh(cached)) {
        setSwitchingToId(null);
        setCurrent(cached.payload);
        return;
      }

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;
      setSwitchingToId(targetLessonId);

      try {
        const data = await fetchLessonSwitch(targetLessonId, controller.signal);
        if (controller.signal.aborted) return;
        putCache(targetLessonId, data);
        setCurrent(data);
        setSwitchingToId(null);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setSwitchingToId(null);
        setSwitchError(err instanceof Error ? err.message : "Could not load lesson.");
      }
    },
    [courseId, fetchLessonSwitch, isEntryFresh, onBeforeSwitch, putCache, switchError],
  );

  // Sync browser Back/Forward buttons cleanly without full reload
  useEffect(() => {
    const onPopState = () => {
      const m = window.location.pathname.match(/\/lessons\/([^/]+)$/);
      const urlLessonId = m?.[1] ? decodeURIComponent(m[1]) : null;
      if (urlLessonId && urlLessonId !== currentLessonIdRef.current) {
        void switchLesson(urlLessonId, { pushHistory: false });
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [switchLesson]);

  const next = current.navigation.next;
  const nextOpen = next?.open;
  // Smart idle preloading ONLY for the immediate next lesson (respects mobile data/2G limits)
  useEffect(() => {
    const nextId = nextOpen ? next?.id : undefined;
    if (!nextId) return;
    if (!shouldPreloadNextLesson()) return;

    const existing = cacheRef.current.get(nextId);
    if (existing && isEntryFresh(existing)) return;
    if (preloadInFlightRef.current.has(nextId)) return;

    const timer = window.setTimeout(() => {
      if (preloadInFlightRef.current.has(nextId)) return;
      preloadInFlightRef.current.add(nextId);
      fetchLessonSwitch(nextId)
        .then((payload) => putCache(nextId, payload))
        .catch(() => {})
        .finally(() => {
          preloadInFlightRef.current.delete(nextId);
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [current.lesson.id, next?.id, nextOpen, fetchLessonSwitch, isEntryFresh, putCache]);

  // Cleanup aborted fetches on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  return {
    current,
    setCurrent,
    switchingToId,
    switchError,
    switchLesson,
    invalidateCachedLesson,
  };
}
