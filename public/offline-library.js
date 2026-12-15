(() => {
  const DB_NAME = "justprem-offline-media";
  const DB_VERSION = 1;
  const MEDIA_DIR = "jp-offline-media-v1";
  const dbRequest = (action) => new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("videos")) db.createObjectStore("videos", { keyPath: "id" });
      if (!db.objectStoreNames.contains("keys")) db.createObjectStore("keys", { keyPath: "profileScope" });
    };
    open.onerror = () => reject(open.error || new Error("Offline storage could not be opened."));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(action.store, action.mode);
      const request = action.run(tx.objectStore(action.store));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Offline library request failed."));
      tx.oncomplete = () => db.close();
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Offline library request failed.")); };
    };
  });

  const status = document.getElementById("status");
  const list = document.getElementById("list");
  const player = document.getElementById("player");
  const video = document.getElementById("video");
  const playingTitle = document.getElementById("playing-title");
  let current = null;
  let tempName = null;

  const formatBytes = (bytes) => {
    if (!bytes) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / (1024 ** i)).toFixed(i > 1 ? 1 : 0)} ${units[i]}`;
  };
  const releasePlayback = async () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (current) URL.revokeObjectURL(current.url);
    current = null;
    player.hidden = true;
    if (tempName && navigator.storage.getDirectory) {
      const root = await navigator.storage.getDirectory().catch(() => null);
      if (root) await root.removeEntry(tempName).catch(() => {});
    }
    tempName = null;
  };

  const play = async (item) => {
    status.textContent = `Preparing “${item.title}” for offline playback…`;
    await releasePlayback();
    try {
      if (!navigator.storage || !navigator.storage.getDirectory) throw new Error("Secure offline file storage is not available in this browser.");
      const root = await navigator.storage.getDirectory();
      const media = await root.getDirectoryHandle(MEDIA_DIR);
      const folder = await media.getDirectoryHandle(item.storageId);
      const keyRecord = await dbRequest({ store: "keys", mode: "readonly", run: (store) => store.get(item.profileScope) });
      if (!keyRecord || !keyRecord.key) throw new Error("The device encryption key is missing. Download this lesson again while online.");
      tempName = `play-${item.storageId}-${crypto.randomUUID()}.mp4`;
      const outputHandle = await root.getFileHandle(tempName, { create: true });
      const output = await outputHandle.createWritable();
      try {
        for (let i = 0; i < item.chunkCount; i += 1) {
          const encryptedHandle = await folder.getFileHandle(`${i}.bin`);
          const stored = new Uint8Array(await (await encryptedHandle.getFile()).arrayBuffer());
          const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: stored.subarray(0, 12) }, keyRecord.key, stored.subarray(12));
          await output.write(new Uint8Array(plain));
        }
        await output.close();
      } catch (error) {
        await output.abort().catch(() => {});
        await root.removeEntry(tempName).catch(() => {});
        tempName = null;
        throw error;
      }
      current = { itemId: item.id, url: URL.createObjectURL(await outputHandle.getFile()) };
      playingTitle.textContent = item.title;
      video.src = current.url;
      player.hidden = false;
      status.textContent = "";
      await video.play().catch(() => {});
      player.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Could not open this offline class.";
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove “${item.title}” from this device?`)) return;
    status.textContent = "Removing saved class…";
    try {
      if (current && current.itemId === item.id) await releasePlayback();
      const root = await navigator.storage.getDirectory();
      const media = await root.getDirectoryHandle(MEDIA_DIR).catch(() => null);
      if (media) await media.removeEntry(item.storageId, { recursive: true }).catch(() => {});
      await dbRequest({ store: "videos", mode: "readwrite", run: (store) => store.delete(item.id) });
      await load();
      status.textContent = "Saved class removed from this device.";
    } catch {
      status.textContent = "Could not remove this class from device storage.";
    }
  };

  const load = async () => {
    const scope = localStorage.getItem("jp-offline-owner-scope");
    if (!scope) {
      list.innerHTML = '<div class="empty">Sign in online once on this device to open your offline library.</div>';
      return;
    }
    try {
      const all = await dbRequest({ store: "videos", mode: "readonly", run: (store) => store.getAll() });
      const items = all.filter((item) => item.profileScope === scope).sort((a, b) => b.storedAt.localeCompare(a.storedAt));
      list.replaceChildren();
      if (!items.length) {
        list.innerHTML = '<div class="empty">No classes saved on this device yet.</div>';
        return;
      }
      for (const item of items) {
        const row = document.createElement("article");
        row.className = "item";
        const details = document.createElement("div");
        const title = document.createElement("div");
        title.className = "title";
        title.textContent = item.title;
        const meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = `${formatBytes(item.bytes)} · ${item.quality} · Saved ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.storedAt))}`;
        const actions = document.createElement("div");
        actions.className = "actions";
        const playButton = document.createElement("button");
        playButton.type = "button";
        playButton.className = "primary";
        playButton.textContent = "Watch offline";
        playButton.addEventListener("click", () => void play(item));
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", () => void remove(item));
        details.append(title, meta);
        actions.append(playButton, removeButton);
        row.append(details, actions);
        list.append(row);
      }
    } catch {
      list.innerHTML = '<div class="empty">Offline storage could not be read. Browser storage may have been cleared.</div>';
    }
  };

  document.getElementById("close-player").addEventListener("click", () => void releasePlayback());
  video.addEventListener("ended", () => void releasePlayback());
  window.addEventListener("pagehide", () => { void releasePlayback(); });
  const cleanTemporaryFiles = async () => {
    if (!navigator.storage || !navigator.storage.getDirectory) return;
    const root = await navigator.storage.getDirectory().catch(() => null);
    if (!root) return;
    for await (const [name] of root.entries()) {
      if (name.startsWith("play-") && name.endsWith(".mp4")) await root.removeEntry(name).catch(() => {});
    }
  };
  void cleanTemporaryFiles().then(load);
})();
