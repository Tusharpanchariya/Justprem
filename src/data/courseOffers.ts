import { COURSES, LEVEL_1_ID, LEVEL_2_ID, SIX_MONTH_ID } from "@/lib/coursePricing";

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
    status: "Registration open · Live from 1 January",
    details: [
      "Full recorded course",
      "4 private live lessons, 90 minutes each",
      "One lesson after each module, at your own pace",
      "Approximately 2 months",
      "Personal corrections for your voice and harmonium",
      "Digital practice manual included",
    ],
  },
  [SIX_MONTH_ID]: {
    category: "Level 3 · Deep immersion",
    title: "Six months of sādhanā",
    description:
      "Half a year to live with the music, the philosophy and your own daily practice, step by step with your teachers.",
    price: "€2,000",
    status: "All places are taken",
    details: [
      "6-month deep immersion",
      "20 live classes",
      "Progressive harmonium training",
      "Deeper kirtan and voice development",
      "Transposition, scales and chords",
      "Mantra, Sanskrit and the philosophy of Bhakti",
      "A personal daily sādhanā",
      "Certification upon completion",
    ],
  },
} as const;
