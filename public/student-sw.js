// Saved lessons: opens the saved page without internet, and decrypts a saved video while it plays.
const CACHE = "jp-saved-lessons-2";
const PAGE = "/saved-lessons.html";
const FILES = [PAGE, "/saved-lessons.js", "/logo-heart.webp", "/saved/page.css", "/saved/photo.webp", "/saved/title.woff2", "/saved/text.woff2"];
const PART_BYTES = 4 * 1024 * 1024; // same as src/lib/student/savedLessonFormat.ts

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("jp-saved-lessons-") && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/saved-video/")) {
    event.respondWith(playSaved(event.request, decodeURIComponent(url.pathname.slice(13))).catch(() => new Response(null, { status: 404 })));
  } else if (FILES.includes(url.pathname) || url.pathname.startsWith("/lesson-thumbs/")) {
    event.respondWith(fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(url.pathname, copy)));
      }
      return response;
    }).catch(() => caches.match(url.pathname)));
  } else if (event.request.mode === "navigate" && (url.pathname.startsWith("/student") || url.pathname === "/auth/login")) {
    event.respondWith(fetch(event.request).catch(() => caches.match(PAGE)));
  }
});

let database;
function read(store, key) {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("jp-saved-lessons", 1);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => {
      request.result.onclose = () => { database = undefined; };
      resolve(request.result);
    };
    request.onerror = () => { database = undefined; reject(request.error); };
  });
  return database.then((db) => new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

async function playSaved(request, id) {
  // Only a player on this site may read it, not an address typed into the browser.
  if (request.destination !== "video") return new Response(null, { status: 403 });
  const lesson = await read("lessons", id);
  const key = lesson && (await read("keys", lesson.owner));
  if (!key) return new Response(null, { status: 404 });

  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") || "");
  const start = range ? Number(range[1]) : 0;
  const end = Math.min(range && range[2] ? Number(range[2]) : Infinity, lesson.bytes - 1);
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${lesson.bytes}` } });

  let at = start;
  const body = new ReadableStream({
    async pull(controller) {
      const part = Math.floor(at / PART_BYTES);
      const { iv, data } = await read("parts", [id, part]);
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data));
      const from = at - part * PART_BYTES;
      const piece = plain.subarray(from, Math.min(plain.length, from + end - at + 1));
      controller.enqueue(piece);
      at += piece.length;
      if (at > end) controller.close();
    },
  }, { highWaterMark: 0 });
  return new Response(body, {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${lesson.bytes}` } : {}),
    },
  });
}
