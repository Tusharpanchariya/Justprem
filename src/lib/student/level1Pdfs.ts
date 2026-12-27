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

export const LEVEL_1_BOOKS: Level1Pdf[] = [
  {
    key: "handbook",
    title: "Harmonium Foundation Handbook",
    description: "The illustrated book, “Play Sing Prem”.",
    fileName: "Harmonium Foundation Handbook.pdf",
  },
  {
    key: "study-book",
    title: "Sound of Devotion · Level 1 with Kirtans",
    description: "The full study book with tabs and links.",
    fileName: "Sound of Devotion - Level 1 with Kirtans.pdf",
  },
];

const lessonPdf = (key: string, name: string): Level1Pdf => ({
  key,
  title: `${key.replace("-", "–")} ${name}`,
  fileName: `${key} ${name.replace(/ · /g, " - ")}.pdf`,
});

/** In the same order as the lessons. */
export const LEVEL_1_LESSON_PDFS: Level1Pdf[] = [
  lessonPdf("1.3", "Introduction to Bhakti Yoga"),
  lessonPdf("1.4", "Nada Yoga and the Sound of Om"),
  lessonPdf("2.1-2.7", "Harmonium and Keys"),
  lessonPdf("3.1", "Vocal Warm-Up with Om · The Voice Within"),
  lessonPdf("3.2", "Sa and Pa Practice · The Way Down"),
  lessonPdf("3.3", "Sargam with the Harmonium · The Seven Steps"),
  lessonPdf("4.1", "Your First Five Major Scales"),
  lessonPdf("4.2", "Natural Minor Scales"),
  lessonPdf("4.3", "Building Major and Minor Chords"),
  lessonPdf("4.4", "Basic Chord Progressions · Chord Families"),
  lessonPdf("5.01", "Namah Sri Vitthala"),
  lessonPdf("5.02", "Mahadev Shambho"),
  lessonPdf("5.03", "Radhe Radhe Govinda"),
  lessonPdf("5.04", "Om Siddhi Buddhi"),
  lessonPdf("5.05", "Narayani Narayani"),
  lessonPdf("5.06", "Guru Dev Guru Dev Namo"),
  lessonPdf("5.07", "Om Mata Kali"),
  lessonPdf("5.08", "Ganapati Bappa Morya"),
  lessonPdf("5.09", "Sitaram, Sitaram"),
  lessonPdf("5.10", "Aadi Parashakti Maa"),
  lessonPdf("5.11", "Hare Krishna"),
];

export const LEVEL_1_PDFS = [...LEVEL_1_BOOKS, ...LEVEL_1_LESSON_PDFS];

export type LessonPdfLink = { key: string; page: number; label: string };

const own = (key: string, page = 1): LessonPdfLink => ({ key, page, label: "Lesson PDF" });
const handbook = (page: number, label = `Handbook, page ${page}`): LessonPdfLink => ({ key: "handbook", page, label });
const HARMONIUM = "2.1-2.7";

/** By lesson id. Lesson 1.1 has no PDF. The first entry opens by itself. */
export const LESSON_PDF_LINKS: Record<string, LessonPdfLink[]> = {
  "1.2": [handbook(10, "Handbook, page 10: “A little story”")],
  "1.3": [own("1.3")],
  "1.4": [own("1.4")],
  "2.1": [own(HARMONIUM, 1), handbook(21)],
  "2.2": [own(HARMONIUM, 15)],
  "2.3": [own(HARMONIUM, 2)],
  "2.4": [handbook(24), own(HARMONIUM, 1)],
  "2.5": [own(HARMONIUM, 20), handbook(25)],
  "2.6": [own(HARMONIUM, 16)],
  "2.7": [own(HARMONIUM, 8)],
  "3.1": [own("3.1")],
  "3.2": [own("3.2")],
  "3.3": [own("3.3")],
  "4.1": [own("4.1")],
  "4.2": [own("4.2")],
  "4.3": [own("4.3")],
  "4.4": [own("4.4")],
  ...Object.fromEntries(
    Array.from({ length: 11 }, (_, index) => [`5.${index + 1}`, [own(`5.${String(index + 1).padStart(2, "0")}`)]]),
  ),
};
