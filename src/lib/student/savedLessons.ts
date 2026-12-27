"use client";

import { useSyncExternalStore } from "react";
import { SAVED_PART_BYTES } from "@/lib/student/savedLessonFormat";

/*
 * Lessons saved for watching without internet. Each video is kept in encrypted pieces in this browser's own
 * storage, so it is never a file on the device. `public/student-sw.js` decrypts it while it plays.
 */

type SavedLesson = {
  id: string;
  owner: string;
  lessonId: string;
  lessonNumber: string;
  title: string;
  bytes: number;
  parts: number;
};
type LessonState = { status: "saving"; percent: number } | { status: "saved" } | { status: "failed"; message: string };

const OWNER_KEY = "jp-offline-owner-scope";
const states = new Map<string, LessonState>();
const cancels = new Map<string, AbortController>();
const listeners = new Set<() => void>();

function setState(lessonId: string, state: LessonState | null) {
  if (state) states.set(lessonId, state);
  else states.delete(lessonId);
  listeners.forEach((listener) => listener());
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("jp-saved-lessons", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("lessons", { keyPath: "id" });
      request.result.createObjectStore("parts");
      request.result.createObjectStore("keys");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(name: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(name, mode);
      const request = action(transaction.objectStore(name));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

async function ownerKey(owner: string) {
  const existing = await run<CryptoKey | undefined>("keys", "readonly", (store) => store.get(owner));
  if (existing) return existing;
  // Not extractable: the browser can use this key, but never hand it out.
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await run("keys", "readwrite", (store) => store.put(key, owner));
  return key;
}

const deleteParts = (id: string) => run("parts", "readwrite", (store) => store.delete(IDBKeyRange.bound([id, 0], [id, Infinity])));

const lessonsOf = async (owner: string | null) =>
  owner ? (await run<SavedLesson[]>("lessons", "readonly", (store) => store.getAll())).filter((item) => item.owner === owner) : [];

/** Lets a page opened directly, not from the dashboard, show what is already saved. */
async function showSavedLessons() {
  const owner = localStorage.getItem(OWNER_KEY);
  for (const { lessonId } of await lessonsOf(owner)) {
    if (!states.has(lessonId) && localStorage.getItem(OWNER_KEY) === owner) setState(lessonId, { status: "saved" });
  }
}

/** Call with the signed-in student. Copies are removed if the course is no longer theirs. */
export async function openSavedLessons(owner: string, enrolled: boolean) {
  try {
    localStorage.setItem(OWNER_KEY, owner);
    for (const item of await lessonsOf(owner)) {
      if (enrolled) setState(item.lessonId, { status: "saved" });
      else await removeSavedLesson(item.lessonId);
    }
  } catch {
    // Private windows can refuse storage; saving then explains itself.
  }
}

/** On sign-out: saved lessons stay on the device but cannot be opened until this student signs in again. */
export function lockSavedLessons() {
  cancels.forEach((cancel) => cancel.abort());
  localStorage.removeItem(OWNER_KEY);
  states.clear();
  listeners.forEach((listener) => listener());
}

export async function removeSavedLesson(lessonId: string) {
  const id = `${localStorage.getItem(OWNER_KEY)}:${lessonId}`;
  await run("lessons", "readwrite", (store) => store.delete(id));
  await deleteParts(id);
  setState(lessonId, null);
}

export const cancelSaving = (lessonId: string) => cancels.get(lessonId)?.abort();

export async function saveLesson(lessonId: string) {
  if (cancels.has(lessonId)) return;
  const cancel = new AbortController();
  const { signal } = cancel;
  cancels.set(lessonId, cancel);
  setState(lessonId, { status: "saving", percent: 0 });
  const url = `/api/student/lessons/${encodeURIComponent(lessonId)}/save`;
  let id = "";

  try {
    await navigator.storage?.persist?.();
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(response.status === 403 ? "This lesson opens with the course." : "The lesson could not be saved. Please try again.");
    const lesson = (await response.json()) as { owner: string; title: string; lessonNumber: string; link: string; bytes: number };
    if (!lesson.bytes) throw new Error("The lesson could not be saved. Please try again.");

    const { quota = 0, usage = 0 } = (await navigator.storage?.estimate?.()) ?? {};
    if (quota && quota - usage < lesson.bytes * 1.05) {
      throw new Error(`This lesson needs ${Math.ceil(lesson.bytes / 1e6)} MB. Free some space and try again.`);
    }

    id = `${lesson.owner}:${lessonId}`;
    localStorage.setItem(OWNER_KEY, lesson.owner);
    const key = await ownerKey(lesson.owner);
    const parts = Math.ceil(lesson.bytes / SAVED_PART_BYTES);
    let direct = true;

    const readPart = async (part: number) => {
      const start = part * SAVED_PART_BYTES;
      const size = Math.min(SAVED_PART_BYTES, lesson.bytes - start);
      for (let attempt = 1; ; attempt += 1) {
        try {
          const file = direct
            ? await fetch(lesson.link, { headers: { Range: `bytes=${start}-${start + size - 1}` }, credentials: "omit", signal })
            : await fetch(`${url}?part=${part}`, { signal });
          const data = file.ok ? await file.arrayBuffer() : null;
          if (data?.byteLength === size) return data;
          throw new Error("incomplete");
        } catch (error) {
          if (signal.aborted || attempt === 5) throw error;
          // The storage may refuse this site's pages; the store then passes the video on.
          direct = false;
          await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
        }
      }
    };

    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < parts) {
        const part = next++;
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await readPart(part));
        signal.throwIfAborted();
        await run("parts", "readwrite", (store) => store.put({ iv, data }, [id, part]));
        done += 1;
        if (!signal.aborted) setState(lessonId, { status: "saving", percent: Math.round((done / parts) * 100) });
      }
    };
    const results = await Promise.allSettled([worker(), worker(), worker()].map((job) => job.catch((error) => {
      cancel.abort();
      throw error;
    })));
    const problem = results.find((result) => result.status === "rejected");
    if (problem) throw problem.reason;

    void fetch(`/lesson-thumbs/${lesson.lessonNumber}.webp`).catch(() => {}); // student-sw.js keeps it for offline
    const saved: SavedLesson = { id, owner: lesson.owner, lessonId, lessonNumber: lesson.lessonNumber, title: lesson.title, bytes: lesson.bytes, parts };
    await run("lessons", "readwrite", (store) => store.put(saved));
    setState(lessonId, { status: "saved" });
  } catch (error) {
    if (id) await deleteParts(id).catch(() => {});
    const stopped = error instanceof DOMException && error.name === "AbortError";
    const known = error instanceof Error && /[a-z]\.$/.test(error.message) && !(error instanceof TypeError) && !(error instanceof DOMException);
    setState(lessonId, stopped ? null : { status: "failed", message: known ? error.message : "Saving stopped. Check your connection and try again." });
  } finally {
    cancels.delete(lessonId);
  }
}

export function useSavedLesson(lessonId: string) {
  return useSyncExternalStore(
    (listener) => {
      if (!listeners.size) void showSavedLessons().catch(() => {});
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => states.get(lessonId),
    () => undefined,
  );
}
