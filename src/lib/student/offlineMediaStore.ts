"use client";

export type OfflineVideo = {
  id: string;
  profileScope: string;
  storageId: string;
  videoRecordId: string;
  courseId: string;
  lessonId: string;
  title: string;
  quality: "360p";
  bytes: number;
  chunkCount: number;
  storedAt: string;
};

type OfflineKeyRecord = { profileScope: string; key: CryptoKey };
type DownloadInput = Omit<OfflineVideo, "id" | "storageId" | "bytes" | "chunkCount" | "storedAt"> & {
  url: string;
  signal?: AbortSignal;
  onProgress?: (progress: { bytes: number; total: number | null }) => void;
};

const DB_NAME = "justprem-offline-media";
const DB_VERSION = 1;
const CHUNK_BYTES = 4 * 1024 * 1024;
const MEDIA_DIR = "jp-offline-media-v1";

type OpfsWritable = { write(data: BufferSource): Promise<void>; close(): Promise<void>; abort(): Promise<void> };
type OpfsFileHandle = { createWritable(): Promise<OpfsWritable>; getFile(): Promise<File> };
type OpfsDirectoryHandle = {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<OpfsDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<OpfsFileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  entries(): AsyncIterableIterator<[string, OpfsDirectoryHandle | OpfsFileHandle]>;
};

function assertBrowserStorage() {
  if (typeof window === "undefined" || !window.indexedDB) {
    throw new Error("Offline video storage is unavailable in this browser.");
  }
  const storage = navigator.storage as unknown as Omit<StorageManager, "getDirectory"> & {
    getDirectory?: () => Promise<OpfsDirectoryHandle>;
  };
  if (!storage?.getDirectory) {
    throw new Error("This browser does not support secure offline video storage. Try an up-to-date Chrome, Edge, or Safari browser.");
  }
  return storage;
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("videos")) db.createObjectStore("videos", { keyPath: "id" });
      if (!db.objectStoreNames.contains("keys")) db.createObjectStore("keys", { keyPath: "profileScope" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open offline storage."));
  });
}

async function dbRequest<T>(storeName: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, mode);
    const result = await new Promise<T>((resolve, reject) => {
      const request = action(tx.objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Offline storage request failed."));
      tx.onabort = () => reject(tx.error || new Error("Offline storage transaction failed."));
    });
    return result;
  } finally {
    db.close();
  }
}

async function getProfileKey(profileScope: string) {
  const existing = await dbRequest<OfflineKeyRecord | undefined>("keys", "readonly", (store) => store.get(profileScope));
  if (existing?.key) return existing.key;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await dbRequest<IDBValidKey>("keys", "readwrite", (store) => store.put({ profileScope, key } satisfies OfflineKeyRecord));
  return key;
}

async function getMediaDirectory(create = true) {
  const root = await assertBrowserStorage().getDirectory!();
  return root.getDirectoryHandle(MEDIA_DIR, { create });
}

export async function cleanupOfflinePlaybackTemps() {
  const root = await assertBrowserStorage().getDirectory!();
  for await (const [name] of root.entries()) {
    if (name.startsWith("play-") && name.endsWith(".mp4")) {
      await root.removeEntry(name).catch(() => {});
    }
  }
}

function abortIfNeeded(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Download cancelled.", "AbortError");
}

async function encryptChunk(key: CryptoKey, chunk: Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    chunk as BufferSource,
  ));
  const output = new Uint8Array(iv.length + encrypted.length);
  output.set(iv);
  output.set(encrypted, iv.length);
  return output;
}

export async function getOfflineVideos(profileScope: string) {
  const all = await dbRequest<OfflineVideo[]>("videos", "readonly", (store) => store.getAll());
  return all.filter((item) => item.profileScope === profileScope).sort((a, b) => b.storedAt.localeCompare(a.storedAt));
}

export async function getOfflineVideo(profileScope: string, videoRecordId: string) {
  const item = await dbRequest<OfflineVideo | undefined>("videos", "readonly", (store) => store.get(`${profileScope}:${videoRecordId}`));
  return item?.profileScope === profileScope ? item : null;
}

export async function downloadOfflineVideo(input: DownloadInput) {
  const storage = assertBrowserStorage();
  const existing = await getOfflineVideo(input.profileScope, input.videoRecordId);
  if (existing) throw new Error("This lesson is already saved on this device.");

  const response = await fetch(input.url, { mode: "cors", credentials: "omit", signal: input.signal });
  if (!response.ok) throw new Error(response.status === 404
    ? "Bunny does not have a downloadable 360p MP4 for this lesson. Enable MP4 fallback for the video and try again."
    : `Bunny could not start the download (HTTP ${response.status}).`);
  if (!response.body) throw new Error("The browser could not read the video stream.");

  const mime = response.headers.get("content-type")?.toLowerCase() || "";
  if (mime && !mime.includes("video/") && !mime.includes("octet-stream")) {
    throw new Error("Bunny returned a non-video file. Confirm that MP4 fallback is enabled for this video.");
  }

  const totalHeader = Number(response.headers.get("content-length"));
  const total = Number.isFinite(totalHeader) && totalHeader > 0 ? totalHeader : null;
  if (total !== null) {
    const estimate = await storage.estimate();
    const available = Math.max(0, (estimate.quota || 0) - (estimate.usage || 0));
    const required = Math.ceil(total * 2.08) + 32 * 1024 * 1024;
    if (available && available < required) {
      throw new Error(`This video needs about ${formatBytes(required)} free on this device (including temporary playback space). Free up storage and try again.`);
    }
  }

  const key = await getProfileKey(input.profileScope);
  const storageId = crypto.randomUUID();
  const directory = await getMediaDirectory(true);
  const videoDirectory = await directory.getDirectoryHandle(storageId, { create: true });
  const reader = response.body.getReader();
  let pending = new Uint8Array(0);
  let bytes = 0;
  let chunkCount = 0;

  const saveChunk = async (chunk: Uint8Array) => {
    abortIfNeeded(input.signal);
    const cipher = await encryptChunk(key, chunk);
    const file = await videoDirectory.getFileHandle(`${chunkCount}.bin`, { create: true });
    const writable = await file.createWritable();
    try {
      await writable.write(cipher as BufferSource);
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
    chunkCount += 1;
    bytes += chunk.length;
    input.onProgress?.({ bytes, total });
  };

  try {
    while (true) {
      abortIfNeeded(input.signal);
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      const merged = new Uint8Array(pending.length + value.length);
      merged.set(pending);
      merged.set(value, pending.length);
      let offset = 0;
      while (merged.length - offset >= CHUNK_BYTES) {
        await saveChunk(merged.subarray(offset, offset + CHUNK_BYTES));
        offset += CHUNK_BYTES;
      }
      pending = merged.slice(offset);
    }
    if (pending.length) await saveChunk(pending);
    abortIfNeeded(input.signal);
    if (!bytes || !chunkCount) throw new Error("Bunny returned an empty video file.");

    const item: OfflineVideo = {
      id: `${input.profileScope}:${input.videoRecordId}`,
      profileScope: input.profileScope,
      storageId,
      videoRecordId: input.videoRecordId,
      courseId: input.courseId,
      lessonId: input.lessonId,
      title: input.title,
      quality: input.quality,
      bytes,
      chunkCount,
      storedAt: new Date().toISOString(),
    };
    await dbRequest<IDBValidKey>("videos", "readwrite", (store) => store.put(item));
    return item;
  } catch (error) {
    await reader.cancel().catch(() => {});
    await directory.removeEntry(storageId, { recursive: true }).catch(() => {});
    throw error;
  }
}

export async function deleteOfflineVideo(item: OfflineVideo) {
  const directory = await getMediaDirectory(false).catch(() => null);
  if (directory) await directory.removeEntry(item.storageId, { recursive: true }).catch(() => {});
  await dbRequest<undefined>("videos", "readwrite", (store) => store.delete(item.id));
}

export async function createOfflinePlayback(item: OfflineVideo) {
  const root = await assertBrowserStorage().getDirectory!();
  const estimate = await navigator.storage.estimate();
  const freeBytes = Math.max(0, (estimate.quota || 0) - (estimate.usage || 0));
  const playbackSpace = Math.ceil(item.bytes * 1.05) + 16 * 1024 * 1024;
  if (freeBytes && freeBytes < playbackSpace) {
    throw new Error(`Free about ${formatBytes(playbackSpace)} on this device before playing the offline copy.`);
  }
  const mediaDirectory = await root.getDirectoryHandle(MEDIA_DIR, { create: false });
  const videoDirectory = await mediaDirectory.getDirectoryHandle(item.storageId, { create: false });
  const keyRecord = await dbRequest<OfflineKeyRecord | undefined>("keys", "readonly", (store) => store.get(item.profileScope));
  if (!keyRecord?.key) throw new Error("The encryption key for this device copy is missing. Download the lesson again while online.");

  const temporaryName = `play-${item.storageId}-${crypto.randomUUID()}.mp4`;
  const temporaryFile = await root.getFileHandle(temporaryName, { create: true });
  const writable = await temporaryFile.createWritable();
  try {
    for (let index = 0; index < item.chunkCount; index += 1) {
      const encryptedFile = await videoDirectory.getFileHandle(`${index}.bin`);
      const stored = new Uint8Array(await (await encryptedFile.getFile()).arrayBuffer());
      const iv = stored.subarray(0, 12);
      const ciphertext = stored.subarray(12);
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv as BufferSource },
        keyRecord.key,
        ciphertext as BufferSource,
      );
      await writable.write(new Uint8Array(plain) as BufferSource);
    }
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    await root.removeEntry(temporaryName).catch(() => {});
    throw new Error(error instanceof Error && error.name === "OperationError"
      ? "This offline copy could not be decrypted. Remove it and download the lesson again."
      : "Could not prepare this lesson for offline playback.");
  }

  const url = URL.createObjectURL(await temporaryFile.getFile());
  let released = false;
  return {
    url,
    release: async () => {
      if (released) return;
      released = true;
      URL.revokeObjectURL(url);
      await root.removeEntry(temporaryName).catch(() => {});
    },
  };
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exponent).toFixed(exponent > 1 ? 1 : 0)} ${units[exponent]}`;
}
