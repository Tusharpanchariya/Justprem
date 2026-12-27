const owner = localStorage.getItem("jp-offline-owner-scope");
const $ = (id) => document.getElementById(id);
const video = $("video");
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const thumb = (lesson) => `/lesson-thumbs/${encodeURIComponent(lesson.lessonNumber)}.webp`;
const megabytes = (bytes) => `${Math.ceil(bytes / 1e6)} MB`;
let lessons = [];
let now = null;

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("jp-saved-lessons", 1);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function load() {
  try {
    const db = await database();
    const all = await new Promise((resolve, reject) => {
      const request = db.transaction("lessons").objectStore("lessons").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return all
      .filter((lesson) => lesson.owner === owner)
      .sort((a, b) => a.lessonNumber.localeCompare(b.lessonNumber, "en", { numeric: true }));
  } catch {
    return []; // nothing saved yet
  }
}

async function remove(lesson) {
  const db = await database();
  await new Promise((resolve, reject) => {
    const change = db.transaction(["lessons", "parts"], "readwrite");
    change.objectStore("lessons").delete(lesson.id);
    change.objectStore("parts").delete(IDBKeyRange.bound([lesson.id, 0], [lesson.id, Infinity]));
    change.oncomplete = resolve;
    change.onabort = () => reject(change.error);
  });
  db.close();
}

const after = (lesson) => lessons[lessons.indexOf(lesson) + 1];

/** Puts a lesson in the player without starting it. */
function choose(lesson) {
  now = lesson;
  document.body.classList.remove("playing");
  video.controls = false;
  video.removeAttribute("src");
  video.load();
  video.poster = thumb(lesson);
  video.setAttribute("aria-label", lesson.title);
  $("big").hidden = false;
  $("big").setAttribute("aria-label", `Play ${lesson.title}`);
  $("label").textContent = `Lesson ${lesson.lessonNumber}`;
  $("title").textContent = lesson.title;
  $("note").textContent = "Plays without internet, on this device only.";
  const next = after(lesson);
  $("next").hidden = !next;
  if (next) $("next").textContent = `Next: ${next.title}`;
  document.querySelectorAll("#list li").forEach((row) => {
    const on = row.dataset.id === lesson.id;
    row.classList.toggle("on", on);
    row.querySelector(".open").setAttribute("aria-current", String(on));
  });
}

function play(lesson) {
  if (now !== lesson || !video.src) {
    choose(lesson);
    video.src = "/saved-video/" + encodeURIComponent(lesson.id);
  }
  $("big").hidden = true;
  video.controls = true;
  video.play().catch(() => {});
}

function row(lesson) {
  const item = document.createElement("li");
  item.dataset.id = lesson.id;
  item.innerHTML = `<button type="button" class="open"><span class="pic"><img alt="" loading="lazy"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span></span><span class="name"><b></b> <span></span><small class="size"></small></span></button><button type="button" class="remove">${BIN}</button>`;
  const [open, bin] = item.children;
  const picture = open.querySelector("img");
  picture.onerror = () => picture.remove(); // the green ground stays
  picture.src = thumb(lesson);
  const [number, title, size] = open.querySelector(".name").children;
  number.textContent = lesson.lessonNumber;
  title.textContent = lesson.title;
  size.textContent = megabytes(lesson.bytes);
  open.onclick = () => {
    play(lesson);
    document.querySelector(".hero").scrollIntoView({ block: "nearest" });
  };
  const calm = () => {
    bin.classList.remove("sure");
    bin.innerHTML = BIN;
    bin.setAttribute("aria-label", `Remove the saved copy of ${lesson.title}`);
  };
  calm();
  bin.onblur = calm;
  // Asks once more: saving it again needs internet.
  bin.onclick = async () => {
    if (!bin.classList.contains("sure")) {
      bin.classList.add("sure");
      bin.textContent = "Remove?";
      bin.setAttribute("aria-label", `Yes, remove ${lesson.title}`);
      bin.focus(); // Safari does not focus a clicked button
      return;
    }
    try {
      await remove(lesson);
      show(now === lesson ? null : now);
    } catch {
      $("note").textContent = "The saved copy could not be removed. Please try again.";
    }
  };
  return item;
}

/** Draws the page. `keep` is the lesson that stays in the player. */
async function show(keep) {
  lessons = owner ? await load() : [];
  $("saved").hidden = !lessons.length;
  $("list").replaceChildren(...lessons.map(row));
  $("total").textContent = `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}, ${megabytes(lessons.reduce((sum, lesson) => sum + lesson.bytes, 0))} on this device`;
  const kept = keep && lessons.find((lesson) => lesson.id === keep.id);
  if (kept) {
    // Keeps playing: only the marks around the player are refreshed.
    now = kept;
    document.querySelector(`#list li[data-id="${CSS.escape(kept.id)}"]`).classList.add("on");
    const next = after(kept);
    $("next").hidden = !next;
    if (next) $("next").textContent = `Next: ${next.title}`;
    return;
  }
  if (lessons.length) return choose(lessons[0]);
  now = null;
  document.body.classList.remove("playing");
  video.controls = false;
  video.removeAttribute("src");
  video.load();
  video.poster = "/saved/photo.webp";
  $("big").hidden = $("next").hidden = true;
  $("add").hidden = false;
  $("label").textContent = "Saved lessons";
  $("title").textContent = owner ? "Take your lessons with you" : "Sign in to open your lessons";
  $("note").textContent = owner
    ? "Press the save button beside a lesson while you have internet. It will wait for you here."
    : "Sign in once with internet, and your saved lessons open here.";
  if (!owner) $("add").textContent = "Sign in";
}

$("big").onclick = () => now && play(now);
$("next").onclick = () => now && after(now) && play(after(now));
video.oncontextmenu = (event) => event.preventDefault();
video.onplay = () => document.body.classList.add("playing");
video.onpause = () => document.body.classList.remove("playing");
video.onerror = () => {
  if (video.getAttribute("src")) $("note").textContent = "This saved copy could not be opened. Save the lesson again when you are online.";
};

function net() {
  $("net").textContent = navigator.onLine ? "Online" : "No internet";
  $("net").classList.toggle("on", navigator.onLine);
}
addEventListener("online", net);
addEventListener("offline", net);
net();
show();
