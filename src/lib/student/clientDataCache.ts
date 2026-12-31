type CacheEntry = {
  body: string;
  status: number;
  statusText: string;
  headers: [string, string][];
  expiresAt: number;
};

type PendingResponse = Omit<CacheEntry, "expiresAt">;
type PendingEntry = {
  promise: Promise<PendingResponse>;
  controller: AbortController;
  subscribers: number;
  hasNonAbortableSubscriber: boolean;
  settled: boolean;
};

const MAX_ENTRIES = 80;
const responseCache = new Map<string, CacheEntry>();
const pendingRequests = new Map<string, PendingEntry>();
let cacheGeneration = 0;

function requestUrl(input: RequestInfo | URL) {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function responseFrom(entry: PendingResponse | CacheEntry) {
  return new Response(entry.body || null, {
    status: entry.status,
    statusText: entry.statusText,
    headers: entry.headers,
  });
}

function pruneExpiredEntries() {
  const now = Date.now();
  for (const [key, entry] of responseCache) {
    if (entry.expiresAt <= now) responseCache.delete(key);
  }
}

function evictOldestEntry() {
  while (responseCache.size >= MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (!oldestKey) return;
    responseCache.delete(oldestKey);
  }
}

export function clearStudentApiCache() {
  cacheGeneration += 1;
  responseCache.clear();
  for (const entry of pendingRequests.values()) entry.controller.abort();
  pendingRequests.clear();
}

function waitForPending(entry: PendingEntry, signal?: AbortSignal) {
  if (!signal) {
    entry.hasNonAbortableSubscriber = true;
    return entry.promise;
  }
  if (signal.aborted) {
    return Promise.reject(new DOMException("The request was aborted.", "AbortError"));
  }

  entry.subscribers += 1;
  return new Promise<PendingResponse>((resolve, reject) => {
    let released = false;
    const release = (wasAborted = false) => {
      if (released) return;
      released = true;
      signal.removeEventListener("abort", handleAbort);
      entry.subscribers = Math.max(0, entry.subscribers - 1);
      if (wasAborted && entry.subscribers === 0 && !entry.hasNonAbortableSubscriber && !entry.settled) {
        // Drop it first, so a page opening right now starts a fresh request instead of joining a cancelled one.
        for (const [key, pending] of pendingRequests) if (pending === entry) pendingRequests.delete(key);
        entry.controller.abort();
      }
    };
    const handleAbort = () => {
      release(true);
      reject(new DOMException("The request was aborted.", "AbortError"));
    };

    signal.addEventListener("abort", handleAbort, { once: true });
    entry.promise.then(
      (value) => {
        release();
        resolve(value);
      },
      (error: unknown) => {
        release();
        reject(error);
      },
    );
  });
}

function createPendingRequest(
  key: string,
  input: RequestInfo | URL,
  init: RequestInit,
  ttlMs: number,
  generation: number,
) {
  const controller = new AbortController();
  const entry = {} as PendingEntry;
  entry.controller = controller;
  entry.subscribers = 0;
  entry.hasNonAbortableSubscriber = false;
  entry.settled = false;
  entry.promise = fetch(input, { ...init, cache: "no-store", signal: controller.signal }).then(async (response) => {
    const body = await response.text();
    const result: PendingResponse = {
      body,
      status: response.status,
      statusText: response.statusText,
      headers: Array.from(response.headers.entries()),
    };

    if (response.status === 401) clearStudentApiCache();
    if (response.ok && ttlMs > 0 && generation === cacheGeneration) {
      try {
        JSON.parse(body);
        evictOldestEntry();
        responseCache.set(key, { ...result, expiresAt: Date.now() + ttlMs });
      } catch {
        // Only valid JSON responses are reusable.
      }
    }
    return result;
  });
  pendingRequests.set(key, entry);
  void entry.promise.then(
    () => {
      entry.settled = true;
      if (pendingRequests.get(key) === entry) pendingRequests.delete(key);
    },
    () => {
      entry.settled = true;
      if (pendingRequests.get(key) === entry) pendingRequests.delete(key);
    },
  );
  return entry;
}

function invalidateForMutation(url: string) {
  if (url.includes("/api/auth/logout")) {
    clearStudentApiCache();
    return;
  }

  const path = url.split("?")[0];
  if (path.endsWith("/resources/download") || path.endsWith("/playback")) return;

  const prefixes = path.includes("/api/student/")
    ? path.includes("/api/student/settings")
      ? ["/api/student/settings", "/api/student/profile", "/api/student/devices"]
      : path.includes("/api/student/devices")
        ? ["/api/student/devices", "/api/student/settings"]
        : path.includes("/api/student/profile")
          ? ["/api/student/"]
          : path.includes("/api/student/library")
            ? ["/api/student/library"]
            : path.includes("/api/student/chord-requests")
              ? ["/api/student/library"]
            : path.includes("/api/student/studio")
              ? ["/api/student/studio", "/api/student/library", "/api/student/progress"]
              : path.includes("/api/student/saved-lessons")
                ? ["/api/student/saved-lessons"]
              : path.includes("/api/student/quizzes")
                ? ["/api/student/quizzes", "/api/student/progress", "/api/student/dashboard", "/api/student/lessons/"]
                : path.includes("/api/student/lessons/")
                  ? ["/api/student/lessons/", "/api/student/dashboard", "/api/student/progress"]
                  : ["/api/student/"]
    : [];

  for (const [key, entry] of pendingRequests) {
    if (!prefixes.some((prefix) => key.includes(prefix))) continue;
    entry.controller.abort();
    pendingRequests.delete(key);
  }
  for (const key of responseCache.keys()) {
    if (prefixes.some((prefix) => key.includes(prefix))) responseCache.delete(key);
  }
}

const PAGE_DATA: Record<string, string> = {
  "/student": "/api/student/dashboard",
  "/student/resources": "/api/student/dashboard",
  "/student/progress": "/api/student/progress",
  "/student/kirtan-guide": "/api/student/studio",
  "/student/pictures-and-stories": "/api/student/dashboard",
  "/student/library": "/api/student/library",
  "/student/profile": "/api/student/profile",
  "/student/settings": "/api/student/settings",
  "/student/quizzes": "/api/student/dashboard",
  "/student/saved": "/api/student/dashboard",
  "/student/help": "/api/student/settings",
};

/** Data already loaded for a page, or null. */
export function cachedStudentPage<T>(href: string): T | null {
  const entry = responseCache.get(PAGE_DATA[href] ?? "");
  return entry && entry.expiresAt > Date.now() ? (JSON.parse(entry.body) as T) : null;
}

/** Load a page's data before it is opened. Already cached data costs nothing. */
export async function warmStudentPage(href: string) {
  if (PAGE_DATA[href]) await studentApiFetch(PAGE_DATA[href]).catch(() => {});
}

/**
 * Deduplicate student JSON reads during navigation and reuse them briefly in
 * this tab. Mutations stay uncached and invalidate the affected read models.
 */
export async function studentApiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: { ttlMs?: number; force?: boolean } = {},
): Promise<Response> {
  const url = requestUrl(input);
  const method = (init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
  const isStudentApi = url.includes("/api/student/");
  const signal = init.signal ?? (input instanceof Request ? input.signal : undefined);
  if (signal?.aborted) throw new DOMException("The request was aborted.", "AbortError");

  if (method !== "GET" || !isStudentApi) {
    if (url.includes("/api/auth/logout")) clearStudentApiCache();
    const response = await fetch(input, init);
    if (response.ok) invalidateForMutation(url);
    return response;
  }

  const key = url;
  const ttlMs = options.ttlMs ?? 300_000;
  pruneExpiredEntries();
  if (!options.force) {
    const cached = responseCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return responseFrom(cached);
    const pending = pendingRequests.get(key);
    if (pending) return responseFrom(await waitForPending(pending, signal));
  }

  const generation = cacheGeneration;
  const pending = createPendingRequest(key, input, init, ttlMs, generation);
  return responseFrom(await waitForPending(pending, signal));
}
