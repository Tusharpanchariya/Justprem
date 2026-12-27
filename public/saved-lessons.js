const owner = localStorage.getItem("jp-offline-owner-scope");
const $ = (id) => document.getElementById(id);
const video = $("video");
video.oncontextmenu = (event) => event.preventDefault();
video.onerror = () => { $("note").textContent = "This saved copy could not be opened. Save the lesson again when you are online."; };

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("jp-saved-lessons", 1);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function play(lesson, row) {
  document.querySelectorAll("li").forEach((item) => item.classList.toggle("on", item === row));
  $("main").classList.add("watching");
  $("stage").hidden = false;
  video.setAttribute("aria-label", lesson.title);
  video.src = "/saved-video/" + encodeURIComponent(lesson.id);
  video.play().catch(() => {});
}

async function show() {
  if (!owner) { $("note").textContent = "Sign in once with internet to open your saved lessons."; return; }
  let lessons = [];
  try {
    const db = await database();
    lessons = await new Promise((resolve, reject) => {
      const request = db.transaction("lessons").objectStore("lessons").getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
  } catch { /* nothing saved yet */ }
  lessons = lessons.filter((lesson) => lesson.owner === owner).sort((a, b) => a.lessonNumber.localeCompare(b.lessonNumber, "en", { numeric: true }));
  $("note").textContent = lessons.length ? "These play without internet, on this device only." : "Nothing saved yet. Use the save button beside a lesson when you are online.";
  for (const lesson of lessons) {
    const row = document.createElement("li");
    const open = document.createElement("button");
    open.className = "open";
    const number = document.createElement("b");
    number.textContent = lesson.lessonNumber;
    const size = document.createElement("span");
    size.className = "size";
    size.textContent = ` ${Math.ceil(lesson.bytes / 1e6)} MB`;
    open.append(number, lesson.title, size);
    open.onclick = () => play(lesson, row);
    row.append(open);
    $("list").append(row);
  }
}
show();
