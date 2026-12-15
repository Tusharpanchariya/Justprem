const CACHE_NAME = "justprem-offline-shell-v1";
const OFFLINE_LIBRARY = "/offline-library.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_LIBRARY, "/offline-library.js"])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("justprem-offline-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === "/offline-library.js") {
    event.respondWith(caches.match("/offline-library.js").then((cached) => cached || fetch(request)));
    return;
  }

  if (
    request.mode !== "navigate" ||
    (url.pathname !== "/student/offline-downloads" && url.pathname !== OFFLINE_LIBRARY)
  ) return;

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(OFFLINE_LIBRARY);
      return cached || new Response("Offline library is unavailable. Open it online once to prepare this device.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }),
  );
});
