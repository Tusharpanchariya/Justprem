// Lessons are no longer kept on the device. This replaces the earlier version in browsers that still have it, and removes itself.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("jp-saved-lessons-")).map((name) => caches.delete(name))))
      .then(() => self.registration.unregister()),
  );
});
