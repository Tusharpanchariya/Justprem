"use client";

import { useEffect, useSyncExternalStore } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";

/** Lessons the student marked to find again. They play only inside the website. */
const API = "/api/student/saved-lessons";
const NONE: ReadonlySet<string> = new Set();

let saved: ReadonlySet<string> | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function show(next: ReadonlySet<string> | null) {
  saved = next;
  listeners.forEach((listener) => listener());
}

function load() {
  loading ??= (async () => {
    try {
      const response = await studentApiFetch(API);
      if (!response.ok) throw new Error();
      show(new Set(((await response.json()) as { lessonIds: string[] }).lessonIds));
    } catch {
      loading = null; // the next page tries again
    }
  })();
  return loading;
}

const send = (lessonIds: string[], keep: boolean) =>
  studentApiFetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lessonIds, saved: keep }),
  });

/** Marks or unmarks a lesson at once, and takes it back if it could not be stored. */
export async function toggleSavedLesson(lessonId: string) {
  const keep = !saved?.has(lessonId);
  const change = (add: boolean) => {
    const next = new Set(saved ?? NONE);
    if (add) next.add(lessonId);
    else next.delete(lessonId);
    show(next);
  };
  change(keep);
  const ok = await send([lessonId], keep).then((response) => response.ok, () => false);
  if (!ok) change(!keep);
  return ok;
}

/** `null` while they load. */
export function useSavedLessons() {
  useEffect(() => void load(), []);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => saved,
    () => null,
  );
}

/** On sign-out: the next student must not see them. The storage entry tells other open tabs to forget too. */
export function clearSavedLessons() {
  loading = null;
  show(null);
  localStorage.setItem("jp-auth-signed-out", String(Date.now()));
}

const OLD_DATABASE = "jp-saved-lessons";
const OLD_OWNER = "jp-offline-owner-scope";

/** The earlier version kept videos on the device. Those lessons become marks, and the copies are removed. */
export async function removeDownloadedLessons() {
  const known = localStorage.getItem(OLD_OWNER);
  const registrations = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
  await Promise.all(registrations.filter((item) => item.active?.scriptURL.endsWith("/student-sw.js")).map((item) => item.unregister()));
  for (const name of (await window.caches?.keys()) ?? []) {
    if (name.startsWith("jp-saved-lessons-") || name === "justprem-offline-shell-v1") await window.caches.delete(name);
  }
  if (!window.indexedDB) return;
  if (!known) return void indexedDB.deleteDatabase(OLD_DATABASE); // copies of someone who signed out

  const lessonIds = await new Promise<string[]>((resolve) => {
    const request = indexedDB.open(OLD_DATABASE, 1);
    request.onupgradeneeded = () => request.transaction?.abort(); // there was nothing on this device
    request.onerror = () => resolve([]);
    request.onsuccess = () => {
      const db = request.result;
      const all = db.transaction("lessons").objectStore("lessons").getAll();
      all.onsuccess = () => {
        db.close();
        resolve((all.result as Array<{ owner: string; lessonId: string }>).filter((item) => item.owner === known).map((item) => item.lessonId));
      };
      all.onerror = () => {
        db.close();
        resolve([]);
      };
    };
  });
  if (lessonIds.length) {
    if (!(await send(lessonIds, true)).ok) return; // keep them, and try again on the next visit
    loading = null;
    await load();
  }
  indexedDB.deleteDatabase(OLD_DATABASE);
  localStorage.removeItem(OLD_OWNER);
}
