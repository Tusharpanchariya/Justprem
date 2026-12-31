import { COURSES, LEVEL_1_ID, LEVEL_2_ID, SIX_MONTH_ID } from "@/lib/coursePricing";

/** What Level 2 teaches, beyond Level 1. */
const LEVEL_2_TOPICS = [
  "5 modules, a step deeper than Level 1",
  "The art of kirtan: singing and leading",
  "All 12 keys, chords and progressions",
  "Sanskrit mantras: pronunciation and meaning",
  "First ragas of Indian classical music",
];

/** The two ways to take Level 2. The names of the two cards on its page, and what is inside each. */
export const LEVEL_2_OPTIONS = {
  recorded: {
    title: "Learn on your own",
    description: "The whole recorded course and all its PDFs, in your own time.",
    details: LEVEL_2_TOPICS.concat("All PDFs and the digital practice manual"),
  },
  lessons: {
    title: "Learn with your teacher",
    description: "The same course, and your teacher beside you on Zoom.",
    details: [
      "Everything from the recorded course",
      "4 private live lessons, 90 minutes each",
      "Personal corrections for your voice and harmonium",
      "At your own pace, approximately 2 months",
    ],
  },
};

/** The three course cards. Level 2 uses the same words on its own page. */
export const COURSE_OFFERS = {
  [LEVEL_1_ID]: {
    category: "Level 1 · Recorded foundation course",
    title: COURSES[LEVEL_1_ID].name,
    description:
      "Your first step into sacred sound. A gentle, self-paced introduction to harmonium, voice and Bhakti music.",
    details: [
      "Fully recorded course: 5 modules, 29 lessons",
      "11 kirtans to learn and play on the harmonium",
      "Introduction to the harmonium: bellows, posture and keys",
      "Vocal foundation: breath, Om, Sa–Pa and sargam",
      "Major and minor scales",
      "Major and minor chords",
      "Family chords: which chords belong together, and why",
      "Foundations of accompanying your own voice",
      "Harmonium Foundation Handbook",
      "Lifetime access to the recorded material",
    ],
  },
  [LEVEL_2_ID]: {
    category: "Level 2 · The Art of Bhakti Music",
    title: COURSES[LEVEL_2_ID].name,
    description:
      "Go deeper into the feeling behind the music. A full recorded course, with a teacher beside you.",
    status: "Registration open · Opens on 5 January",
    details: [
      ...LEVEL_2_TOPICS,
      "4 private live lessons, 90 minutes each",
      "Personal corrections for your voice and harmonium",
      "Digital practice manual included",
    ],
  },
  [SIX_MONTH_ID]: {
    category: "Level 3 · Deep immersion",
    title: "Six months of sādhanā",
    description:
      "Not a class, but a small circle. For half a year you live with the music, the philosophy and your own daily practice, with your teachers beside you.",
    priceNote: "or in installments that we agree with you",
    status: "The next circle · few places",
    details: [
      "6-month deep immersion",
      "20 live sessions with your teachers",
      "A small group, so every voice is heard",
      "Progressive harmonium training",
      "Deeper kirtan and voice development",
      "Transposition, scales and chords",
      "Mantra, Sanskrit and the philosophy of Bhakti",
      "A personal daily sādhanā",
      "Certification upon completion",
    ],
  },
} as const;
