// Run with node --experimental-strip-types scripts/check-academy.mjs
import assert from "node:assert/strict";
import { COURSE_MODULES } from "../src/data/courseData.ts";
import { LEVEL_1_KIRTANS } from "../src/data/kirtansLevel1.ts";
import { LESSON_PDF_LINKS, LEVEL_1_LESSON_PDFS, lessonVideoFile, mayOpenLevel1Pdf } from "../src/lib/student/level1Pdfs.ts";
import { LESSON_QUIZZES, lessonQuestionId, lessonQuizId, storyText } from "../src/data/lessonQuizzes.ts";
import { signInsToReplace } from "../src/lib/student/deviceRules.ts";
import { addPlayed, firstMissingSecond, isPlayedToTheEnd, lessonsWithQuizToDo, openLessonIds } from "../src/lib/student/lessonOrder.ts";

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
  // The video files are stored in the order of the book: 05.01.mp4 is Om Gan Ganpataye.
  assert.equal(lessonVideoFile(id), "05." + String(index + 1).padStart(2, "0"));
  assert.equal(mayOpenLevel1Pdf(pdf.key, { course: false, book: true }), false);
}
for (const lesson of modules.slice(0, 18)) assert.equal(lessonVideoFile(lesson.id), "0" + lesson.id.replace(".", ".0"));
assert.equal(new Set(modules.map((l) => lessonVideoFile(l.id))).size, 29);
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
// A jump to the end, and the part that is missing. Playing it finishes the lesson.
assert.equal(isPlayedToTheEnd([[0, 3], [86, 90]], 89, 89), false);
assert.equal(firstMissingSecond([[0, 3], [86, 90]], 89, 89), 3);
assert.equal(firstMissingSecond([[1, 40], [60, 90]], 89, 89), 40);
assert.equal(firstMissingSecond([], 89, 89), 0);
assert.equal(isPlayedToTheEnd(addPlayed([[0, 3], [86, 90]], [[3, 90]], 84), 89, 89), true);
assert.equal(isPlayedToTheEnd(addPlayed([], [[0, 90]], Infinity), 89, 89), true);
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

// The story and quiz after each video: none in Module 1, one for every other lesson.
const withoutQuiz = modules.filter((l) => !LESSON_QUIZZES.some((quiz) => quiz.lessonId === l.id));
assert.deepEqual(withoutQuiz.map((l) => l.id), COURSE_MODULES[0].lessons.map((l) => l.id));
for (const quiz of LESSON_QUIZZES) {
  assert(COURSE_MODULES.find((m) => m.id === quiz.moduleId).lessons.some((l) => l.id === quiz.lessonId));
  assert(storyText(quiz).length > 200 && quiz.questions.length === 2);
  assert(quiz.questions.every(([, options, correct]) => options.length === 3 && options[correct]));
}
const questionIds = LESSON_QUIZZES.flatMap((quiz) => quiz.questions.map((_, index) => lessonQuestionId(quiz.lessonId, index)));
assert.equal(new Set(questionIds).size, 50);

const added = "2027-01-01T00:00:00Z";
const quizzes = LESSON_QUIZZES.map((quiz) => ({ id: lessonQuizId(quiz.lessonId), lesson_id: quiz.lessonId, scope: "lesson", is_required: true, questionCount: 2, created_at: added }));
const opens = (progress, answered = [], list = quizzes) => {
  const map = new Map(progress);
  return openLessonIds(modules.map((l) => l.id), map, false, lessonsWithQuizToDo(list, new Set(answered), map));
};
const after = { status: "completed", completed_at: "2027-01-02T00:00:00Z" };
const before = { status: "completed", completed_at: "2026-12-20T00:00:00Z" };
assert(opens([["1.4", after]]).has("2.1"));
assert(!opens([["2.1", after]]).has("2.2"));
assert(opens([["2.1", after]], ["quiz-lesson-2-1"]).has("2.2"));
assert(opens([["2.1", before]]).has("2.2"));
assert(opens([["2.1", after], ["2.2", { status: "in_progress" }]]).has("2.2"));
assert(opens([["2.1", after]], [], quizzes.map((quiz) => ({ ...quiz, is_required: false }))).has("2.2"));
assert(!opens([["2.1", { status: "in_progress" }]], ["quiz-lesson-2-1"]).has("2.2"));

// Two places, and a student who signs in again on the same kind of device is not stopped.
const at = (id, device_type, operating_system, day) => ({ id, device_type, operating_system, last_active_at: `2026-12-${day}T00:00:00Z` });
const iPhone = { device_type: "mobile", operating_system: "iOS" };
const laptop = { device_type: "desktop", operating_system: "macOS" };
const windows = { device_type: "desktop", operating_system: "Windows" };
const phoneAndLaptop = [at("phone", "mobile", "iOS", 10), at("laptop", "desktop", "macOS", 20)];
assert.deepEqual(signInsToReplace([phoneAndLaptop[0]], iPhone, 2), []);
assert.deepEqual(signInsToReplace(phoneAndLaptop, iPhone, 2), ["phone"]);
assert.deepEqual(signInsToReplace(phoneAndLaptop, laptop, 2), ["laptop"]);
assert.deepEqual(signInsToReplace(phoneAndLaptop, windows, 2), []);
const twoPhones = [at("new", "mobile", "iOS", 20), at("old", "mobile", "iOS", 10)];
assert.deepEqual(signInsToReplace(twoPhones, iPhone, 2), ["old"]);
assert.deepEqual(signInsToReplace(twoPhones, laptop, 2), ["old"]);
const unknown = { device_type: "desktop", operating_system: "Unknown OS" };
assert.deepEqual(signInsToReplace([at("a", "desktop", "Unknown OS", 10), at("b", "desktop", "Unknown OS", 20)], unknown, 2), []);
// Four active from before the limit: enough go to leave two, or nobody is signed out for nothing.
const four = [at("w1", "desktop", "Windows", 10), at("w2", "desktop", "Windows", 11), at("w3", "desktop", "Windows", 12), at("mac", "desktop", "macOS", 13)];
assert.deepEqual(signInsToReplace(four, windows, 2), ["w1", "w2", "w3"]);
assert.deepEqual(signInsToReplace(four, iPhone, 2), []);

console.log(
  "PASS: 29 lessons, 11 titles, keys and stable IDs, PDF mapping, book-only access, video threshold, unlocks, 25 lesson stories, and the two-device rule.",
);
