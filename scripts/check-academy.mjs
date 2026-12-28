// Run with node --experimental-strip-types scripts/check-academy.mjs
import assert from "node:assert/strict";
import { COURSE_MODULES } from "../src/data/courseData.ts";
import { LEVEL_1_KIRTANS } from "../src/data/kirtansLevel1.ts";
import { LESSON_PDF_LINKS, LEVEL_1_LESSON_PDFS, mayOpenLevel1Pdf } from "../src/lib/student/level1Pdfs.ts";
import { addPlayed, isPlayedToTheEnd, openLessonIds } from "../src/lib/student/lessonOrder.ts";

// Independent reference from the supplied Lotus book, in chapter order.
const book = [
  ["Om Gan Ganpataye", "D#", "5.8"],
  ["Shri Ram Jai Ram", "C", "5.9"],
  ["Jagadambe Maa", "Cm", "5.10"],
  ["Om Namo Gurudev Namo", "C", "5.6"],
  ["Shiva Shiva Shambho", "Dm", "5.2"],
  ["Om Mata Kali", "Cm", "5.7"],
  ["Om Namo Narayani", "G", "5.5"],
  ["Sri Vitthala Giridhari", "Dm", "5.1"],
  ["Radhe Radhe Govinda", "Cm", "5.3"],
  ["Siddhi Buddhi", "C", "5.4"],
  ["Hare Krishna", "Am", "5.11"],
];
const modules = COURSE_MODULES.flatMap((m) => m.lessons);
assert.equal(modules.length, 29);
assert.equal(LEVEL_1_KIRTANS.length, book.length);
for (const [index, [title, key, id]] of book.entries()) {
  const k = LEVEL_1_KIRTANS[index],
    lesson = COURSE_MODULES[4].lessons[index];
  const number = "5." + (index + 1);
  assert.deepEqual([k.title, k.originalKey, k.lessonId, k.number], [title, key, id, number]);
  assert.deepEqual([lesson.title, lesson.id, lesson.lessonNumber], [title, id, number]);
  const pdf = LEVEL_1_LESSON_PDFS.find((p) => p.key === LESSON_PDF_LINKS[id][0].key);
  assert.equal(pdf.title, number + " " + title);
  assert.equal(mayOpenLevel1Pdf(pdf.key, { course: false, book: true }), false);
}
assert.deepEqual(
  COURSE_MODULES[1].lessons.map((l) => LESSON_PDF_LINKS[l.id][0].page),
  [1, 15, 2, 3, 20, 16, 8],
);
assert.equal(LESSON_PDF_LINKS["2.4"][1].page, 24);
assert.equal(isPlayedToTheEnd([[97, 100]], 100, 100), false);
assert.equal(
  isPlayedToTheEnd(
    [
      [0, 60],
      [20, 60],
    ],
    100,
    100,
  ),
  false,
);
assert.equal(isPlayedToTheEnd([[0, 89]], 99, 99), false);
assert.equal(
  isPlayedToTheEnd(
    [
      [0, 45],
      [45, 90],
    ],
    100,
    100,
  ),
  true,
);
assert.equal(isPlayedToTheEnd([[100, 200]], 100, 100), false);
assert.equal(isPlayedToTheEnd(addPlayed([], [[0, 100]], 2), 100, 100), false);
const open = openLessonIds(
  modules.map((l) => l.id),
  new Map([
    ["1.4", { status: "completed" }],
    ["5.8", { status: "completed" }],
  ]),
  false,
);
assert(open.has("1.1") && open.has("2.1") && open.has("5.9") && !open.has("5.10"));
console.log(
  "PASS: 29 lessons, 11 titles, keys and stable IDs, PDF mapping, book-only access, video threshold and unlocks.",
);
