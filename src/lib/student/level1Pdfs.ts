/**
 * Every PDF of Level 1, and the page each lesson opens it at.
 * The files are private: `level-1/<key>.pdf` in the "course-materials" storage bucket.
 * `scripts/upload-level-1-pdfs.mjs` puts them there, and a PDF shows on the site once its file is in place.
 * This file has no imports, so that script can read it too.
 */
export const LEVEL_1_PDF_FOLDER = "level-1";

export type Level1Pdf = {
  key: string;
  title: string;
  /** What it is, in one line. */
  description?: string;
  fileName: string;
};

export type Level1LessonPdf = Level1Pdf & { moduleId: string };

/** Just Play Sing Prem. The inside is the same, only the cover is different. */
export const LEVEL_1_BOOK_COVERS: Level1Pdf[] = [
  {
    key: "handbook-woman",
    title: "Just Play Sing Prem · Level One",
    description: "The digital book, with the woman on the cover.",
    fileName: "Just Play Sing Prem - Level One (cover 1).pdf",
  },
  {
    key: "handbook",
    title: "Just Play Sing Prem · Level One",
    description: "The digital book, with the man on the cover.",
    fileName: "Just Play Sing Prem - Level One (cover 2).pdf",
  },
];

export const LEVEL_1_STUDY_BOOK: Level1Pdf = {
  key: "study-book",
  title: "Sound of Devotion · Level 1 with Kirtans",
  description: "The full study book with tabs and links.",
  fileName: "Sound of Devotion - Level 1 with Kirtans.pdf",
};

/** The mantra book. It stands beside the kirtans: first the mantra is said, then its kirtan is sung. */
export const ESSENTIAL_MANTRAS: Level1Pdf = {
  key: "essential-mantras",
  title: "Ten Essential Mantras",
  description: "Ten mantras for daily life. Each one opens inside an old painting, with its meaning, a small practice and the kirtan to sing after it.",
  fileName: "Just Prem - Ten Essential Mantras - Level 1.pdf",
};

const lessonPdf = (number: string, name: string, key = number): Level1LessonPdf => ({
  key,
  moduleId: `module-${number[0]}`,
  title: `${number.replace("-", "–")} ${name}`,
  fileName: `${number} ${name.replace(/ · |: /g, " - ")}.pdf`,
});

/**
 * In the order of the book. The storage key holds the name as well as the number, because the numbers changed in
 * December 2026: a file from the first upload can then never open for another kirtan.
 */
const KIRTAN_PDFS: [lessonId: string, number: string, name: string, key: string][] = [
  ["5.8", "5.1", "Om Gan Ganpataye", "kirtan-om-gan-ganpataye"],
  ["5.9", "5.2", "Shri Ram Jai Ram", "kirtan-shri-ram-jai-ram"],
  ["5.10", "5.3", "Jagadambe Maa", "kirtan-jagadambe-maa"],
  ["5.6", "5.4", "Om Namo Gurudev Namo", "kirtan-om-namo-gurudev-namo"],
  ["5.2", "5.5", "Shiva Shiva Shambho", "kirtan-shiva-shiva-shambho"],
  ["5.7", "5.6", "Om Mata Kali", "kirtan-om-mata-kali"],
  ["5.5", "5.7", "Om Namo Narayani", "kirtan-om-namo-narayani"],
  ["5.1", "5.8", "Sri Vitthala Giridhari", "kirtan-sri-vitthala-giridhari"],
  ["5.3", "5.9", "Radhe Radhe Govinda", "kirtan-radhe-radhe-govinda"],
  ["5.4", "5.10", "Siddhi Buddhi", "kirtan-siddhi-buddhi"],
  ["5.11", "5.11", "Hare Krishna", "kirtan-hare-krishna"],
];

/** The number under which the private video of each kirtan is stored: the number of the book, not the lesson id. */
const KIRTAN_VIDEO_NUMBERS = new Map(KIRTAN_PDFS.map(([lessonId, number]) => [lessonId, number]));

/** Lesson id "5.8" is Om Gan Ganpataye, the first kirtan of the book, so its file is 05.01.mp4. justprem.in opens the same files. */
export const lessonVideoFile = (lessonId: string) =>
  (KIRTAN_VIDEO_NUMBERS.get(lessonId) ?? lessonId).split(".").map((part) => part.padStart(2, "0")).join(".");

const HARMONIUM = "2.1-2.7";

/** In the same order as the lessons. */
export const LEVEL_1_LESSON_PDFS: Level1LessonPdf[] = [
  lessonPdf("1.3", "Introduction to Bhakti Yoga"),
  lessonPdf("1.4", "Nada Yoga & the Sound of Om"),
  lessonPdf(HARMONIUM, "Harmonium and Keys"),
  lessonPdf("3.1", "Vocal Warm-Up with Om · The Voice Within"),
  lessonPdf("3.2", "Sa & Pa Practice · The Way Down"),
  lessonPdf("3.3", "Sargam with the Harmonium · The Seven Steps"),
  lessonPdf("4.1", "Scales"),
  lessonPdf("4.2", "Minor Scales"),
  lessonPdf("4.3", "Chords: Major & Minor"),
  lessonPdf("4.4", "Chord Families"),
  ...KIRTAN_PDFS.map(([, number, name, key]) => lessonPdf(number, name, key)),
];

/**
 * The kirtan of the week, newest first: one practice page that every student of the course can open, whatever lesson they are in.
 * These small files travel with the website, in `src/assets/weekly/<key>.pdf`.
 */
export const WEEKLY_PDFS: Level1Pdf[] = [
  {
    key: "week-shri-ram-jai-ram",
    title: "Shri Ram Jai Ram · Practice page",
    description: "The words, three chords and five small days of practice.",
    fileName: "Shri Ram Jai Ram - Practice page.pdf",
  },
];

export const LEVEL_1_PDFS: Level1Pdf[] = [...WEEKLY_PDFS, ...LEVEL_1_BOOK_COVERS, LEVEL_1_STUDY_BOOK, ESSENTIAL_MANTRAS, ...LEVEL_1_LESSON_PDFS];

/**
 * The lesson PDFs of modules 1 to 4 also exist in these languages, as `level-1/<language>/<key>.pdf`.
 * Same pages as the English file. A language shows on the site once its file is in place.
 */
export const PDF_LANGUAGES = [
  { id: "es", name: "Español", fileName: "Spanish" },
  { id: "fr", name: "Français", fileName: "French" },
  { id: "it", name: "Italiano", fileName: "Italian" },
  { id: "de", name: "Deutsch", fileName: "German" },
  { id: "ru", name: "Русский", fileName: "Russian" },
  { id: "zh-Hans", name: "简体中文", fileName: "Chinese Simplified" },
  { id: "zh-Hant", name: "繁體中文", fileName: "Chinese Traditional" },
] as const;

export type PdfLanguage = (typeof PDF_LANGUAGES)[number]["id"];

export const TRANSLATED_PDF_KEYS: string[] = LEVEL_1_LESSON_PDFS.filter((pdf) => pdf.moduleId !== "module-5").map((pdf) => pdf.key);

/** The course opens every PDF. The book on its own opens the book, with both covers. */
export const mayOpenLevel1Pdf = (key: string, owns: { course: boolean; book: boolean }) =>
  owns.course || (owns.book && LEVEL_1_BOOK_COVERS.some((cover) => cover.key === key));

/** One PDF for the whole module, shown at the top of it. */
export const MODULE_PDF_KEYS: Record<string, string> = { "module-2": HARMONIUM };

export type LessonPdfLink = { key: string; page: number; label: string };

const own = (key: string, page = 1): LessonPdfLink => ({ key, page, label: "Lesson PDF" });

/** By lesson id. Lessons 1.1 and 1.2 have no PDF. The first entry opens by itself. */
export const LESSON_PDF_LINKS: Record<string, LessonPdfLink[]> = {
  "1.3": [own("1.3")],
  "1.4": [own("1.4")],
  "2.1": [own(HARMONIUM, 1)],
  "2.2": [own(HARMONIUM, 15)],
  "2.3": [own(HARMONIUM, 2)],
  "2.4": [own(HARMONIUM, 3), { key: "handbook", page: 24, label: "Level One book, page 24" }],
  "2.5": [own(HARMONIUM, 20)],
  "2.6": [own(HARMONIUM, 16)],
  "2.7": [own(HARMONIUM, 8)],
  "3.1": [own("3.1")],
  "3.2": [own("3.2")],
  "3.3": [own("3.3")],
  "4.1": [own("4.1")],
  "4.2": [own("4.2")],
  "4.3": [own("4.3")],
  "4.4": [own("4.4")],
  ...Object.fromEntries(KIRTAN_PDFS.map(([lessonId, , , key]) => [lessonId, [own(key)]])),
};
