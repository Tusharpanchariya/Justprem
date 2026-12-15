export type TusUploadAuth = {
  endpoint: string;
  libraryId: string;
  videoId: string;
  collectionId: string | null;
  expirationTime: number;
  signature: string;
  metadata: {
    filetype: string;
    title: string;
    collection?: string;
  };
};

export type TusUploadProgress = {
  bytesUploaded: number;
  bytesTotal: number;
  percentage: number;
  speedBytesPerSec: number;
};

export type StoredTusSession = {
  fingerprint: string;
  uploadUrl: string;
  courseVideoRowId: string;
  bunnyVideoId: string;
  fileName: string;
  fileSize: number;
  createdAt: number;
};

const STORAGE_PREFIX = "jp_bunny_tus_v1:";
const CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB chunks (safe for multi-GB transfers)
const RETRY_DELAYS_MS = [0, 3000, 5000, 10000, 20000];

function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function buildTusFileFingerprint(file: File, lessonId: string): string {
  return `${lessonId}::${file.name}::${file.size}::${file.lastModified}`;
}

export function loadStoredTusSession(fingerprint: string): StoredTusSession | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${fingerprint}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTusSession;
    // Discard stale local resume pointers older than 6 hours
    if (!parsed.uploadUrl || Date.now() - parsed.createdAt > 6 * 3600 * 1000) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${fingerprint}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredTusSession(session: StoredTusSession) {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${session.fingerprint}`, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearStoredTusSession(fingerprint: string) {
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${fingerprint}`);
  } catch {
    // ignore
  }
}

function resolveUploadLocationUrl(endpoint: string, locationHeader: string): string {
  try {
    return new URL(locationHeader, endpoint).toString();
  } catch {
    return locationHeader;
  }
}

function buildBunnyTusHeaders(auth: TusUploadAuth): Record<string, string> {
  return {
    AuthorizationSignature: auth.signature,
    AuthorizationExpire: String(auth.expirationTime),
    LibraryId: String(auth.libraryId),
    VideoId: auth.videoId,
  };
}

/**
 * Native Browser TUS 1.0.0 Resumable Uploader for Bunny Stream.
 * - Streams 5 MB File.slice() chunks directly from browser to https://video.bunnycdn.com/tusupload
 * - Persists TUS Location URL in localStorage so dropped/paused multi-GB uploads resume cleanly via HEAD offset check
 * - Implements exponential retry delays, accurate byte-level progress, pause/abort, and zero full-file RAM buffering
 */
export class BunnyTusUploadTask {
  private readonly file: File;
  private readonly auth: TusUploadAuth;
  private readonly fingerprint: string;
  private readonly courseVideoRowId: string;
  private readonly onProgress?: (p: TusUploadProgress) => void;
  private readonly onStatus?: (msg: string) => void;

  private uploadUrl: string | null = null;
  private activeXhr: XMLHttpRequest | null = null;
  private paused = false;
  private cancelled = false;

  constructor(params: {
    file: File;
    auth: TusUploadAuth;
    fingerprint: string;
    courseVideoRowId: string;
    existingUploadUrl?: string | null;
    onProgress?: (p: TusUploadProgress) => void;
    onStatus?: (msg: string) => void;
  }) {
    this.file = params.file;
    this.auth = params.auth;
    this.fingerprint = params.fingerprint;
    this.courseVideoRowId = params.courseVideoRowId;
    this.uploadUrl = params.existingUploadUrl ?? null;
    this.onProgress = params.onProgress;
    this.onStatus = params.onStatus;
  }

  pause() {
    this.paused = true;
    if (this.activeXhr) {
      this.activeXhr.abort();
      this.activeXhr = null;
    }
  }

  cancel() {
    this.cancelled = true;
    this.paused = true;
    if (this.activeXhr) {
      this.activeXhr.abort();
      this.activeXhr = null;
    }
    clearStoredTusSession(this.fingerprint);
  }

  private async createTusSession(): Promise<string> {
    const metadataParts = [
      `filetype ${encodeBase64Utf8(this.auth.metadata.filetype || this.file.type || "video/mp4")}`,
      `title ${encodeBase64Utf8(this.auth.metadata.title || this.file.name)}`,
    ];
    if (this.auth.metadata.collection) {
      metadataParts.push(`collection ${encodeBase64Utf8(this.auth.metadata.collection)}`);
    }

    const res = await fetch(this.auth.endpoint, {
      method: "POST",
      headers: {
        "Tus-Resumable": "1.0.0",
        "Upload-Length": String(this.file.size),
        "Upload-Metadata": metadataParts.join(","),
        ...buildBunnyTusHeaders(this.auth),
      },
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`TUS initialization failed (HTTP ${res.status}): ${txt || res.statusText}`);
    }

    const location = res.headers.get("Location") || res.headers.get("location");
    if (!location) {
      throw new Error("Bunny TUS server did not return an upload Location URL.");
    }

    const resolvedUrl = resolveUploadLocationUrl(this.auth.endpoint, location);
    saveStoredTusSession({
      fingerprint: this.fingerprint,
      uploadUrl: resolvedUrl,
      courseVideoRowId: this.courseVideoRowId,
      bunnyVideoId: this.auth.videoId,
      fileName: this.file.name,
      fileSize: this.file.size,
      createdAt: Date.now(),
    });
    return resolvedUrl;
  }

  private async fetchRemoteOffset(url: string): Promise<number | null> {
    const res = await fetch(url, {
      method: "HEAD",
      headers: {
        "Tus-Resumable": "1.0.0",
        ...buildBunnyTusHeaders(this.auth),
      },
    });
    if (res.status === 404 || res.status === 410) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Unable to inspect TUS upload offset (HTTP ${res.status}).`);
    }
    const offsetStr = res.headers.get("Upload-Offset") || res.headers.get("upload-offset");
    const parsed = Number(offsetStr);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return parsed;
  }

  private sendChunk(
    url: string,
    offset: number,
    chunk: Blob,
    startTimeMs: number,
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      this.activeXhr = xhr;

      xhr.open("PATCH", url);
      xhr.timeout = 120_000;
      xhr.setRequestHeader("Tus-Resumable", "1.0.0");
      xhr.setRequestHeader("Upload-Offset", String(offset));
      xhr.setRequestHeader("Content-Type", "application/offset+octet-stream");

      const bunnyHeaders = buildBunnyTusHeaders(this.auth);
      for (const [k, v] of Object.entries(bunnyHeaders)) {
        xhr.setRequestHeader(k, v);
      }

      xhr.upload.onprogress = (evt) => {
        if (!this.onProgress) return;
        const uploaded = Math.min(this.file.size, offset + (evt.lengthComputable ? evt.loaded : 0));
        const elapsedSec = Math.max(0.2, (Date.now() - startTimeMs) / 1000);
        const speed = uploaded / elapsedSec;
        this.onProgress({
          bytesUploaded: uploaded,
          bytesTotal: this.file.size,
          percentage: this.file.size > 0 ? Math.min(99.9, (uploaded / this.file.size) * 100) : 0,
          speedBytesPerSec: speed,
        });
      };

      xhr.onload = () => {
        this.activeXhr = null;
        if (xhr.status >= 200 && xhr.status < 300) {
          const nextOffsetHeader = xhr.getResponseHeader("Upload-Offset");
          const nextOffset = nextOffsetHeader ? Number(nextOffsetHeader) : offset + chunk.size;
          resolve(Number.isFinite(nextOffset) ? nextOffset : offset + chunk.size);
        } else {
          const err = new Error(`Chunk upload failed (HTTP ${xhr.status}): ${xhr.responseText || xhr.statusText}`);
          (err as Error & { status?: number }).status = xhr.status;
          reject(err);
        }
      };

      xhr.onerror = () => {
        this.activeXhr = null;
        reject(new Error("Network interruption during video chunk transfer."));
      };

      xhr.ontimeout = () => {
        this.activeXhr = null;
        reject(new Error("Chunk upload timed out."));
      };

      xhr.onabort = () => {
        this.activeXhr = null;
        reject(new Error(this.cancelled ? "UPLOAD_CANCELLED" : "UPLOAD_PAUSED"));
      };

      xhr.send(chunk);
    });
  }

  async start(): Promise<{ status: "completed" | "paused" | "cancelled" }> {
    this.paused = false;
    this.cancelled = false;
    const startedAt = Date.now();

    let offset = 0;

    if (this.uploadUrl) {
      this.onStatus?.("Checking previous upload offset...");
      const remoteOffset = await this.fetchRemoteOffset(this.uploadUrl);
      if (remoteOffset === null) {
        clearStoredTusSession(this.fingerprint);
        this.uploadUrl = null;
      } else {
        offset = remoteOffset;
      }
    }

    if (!this.uploadUrl) {
      this.onStatus?.("Creating direct Bunny Stream transfer session...");
      this.uploadUrl = await this.createTusSession();
      offset = 0;
    }

    while (offset < this.file.size) {
      if (this.cancelled) return { status: "cancelled" };
      if (this.paused) return { status: "paused" };

      const chunk = this.file.slice(offset, Math.min(this.file.size, offset + CHUNK_SIZE_BYTES));
      let attempt = 0;

      while (true) {
        try {
          offset = await this.sendChunk(this.uploadUrl, offset, chunk, startedAt);
          this.onProgress?.({
            bytesUploaded: offset,
            bytesTotal: this.file.size,
            percentage: this.file.size > 0 ? Math.min(100, (offset / this.file.size) * 100) : 100,
            speedBytesPerSec: offset / Math.max(0.2, (Date.now() - startedAt) / 1000),
          });
          break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg === "UPLOAD_CANCELLED") return { status: "cancelled" };
          if (msg === "UPLOAD_PAUSED") return { status: "paused" };

          const httpStatus = (err as Error & { status?: number }).status;
          // 409/412 offset mismatch: re-sync offset via HEAD immediately
          if ((httpStatus === 409 || httpStatus === 412) && this.uploadUrl) {
            const synced = await this.fetchRemoteOffset(this.uploadUrl);
            if (synced !== null) {
              offset = synced;
              break;
            }
          }

          if (attempt >= RETRY_DELAYS_MS.length || (httpStatus && httpStatus >= 400 && httpStatus < 404)) {
            throw err;
          }

          const delay = RETRY_DELAYS_MS[attempt] ?? 10_000;
          attempt += 1;
          this.onStatus?.(`Connection interrupted — retrying chunk in ${Math.round(delay / 1000)}s...`);
          await new Promise((r) => setTimeout(r, delay));

          if (this.cancelled) return { status: "cancelled" };
          if (this.paused) return { status: "paused" };

          if (this.uploadUrl) {
            const refreshed = await this.fetchRemoteOffset(this.uploadUrl).catch(() => null);
            if (refreshed !== null) offset = refreshed;
          }
        }
      }
    }

    clearStoredTusSession(this.fingerprint);
    this.onProgress?.({
      bytesUploaded: this.file.size,
      bytesTotal: this.file.size,
      percentage: 100,
      speedBytesPerSec: this.file.size / Math.max(0.2, (Date.now() - startedAt) / 1000),
    });
    return { status: "completed" };
  }
}
