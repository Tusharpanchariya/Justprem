import { LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID, SIX_MONTH_ID } from "@/lib/coursePricing";

/** "interest_only": the course cannot be bought, and its page shows the interest form. */
export type CourseAvailability = "coming_soon" | "published" | "interest_only";

/**
 * Re-enable the original pages and enrollment by changing a course to "published".
 * Keep this source of truth shared by routes, course cards and registration endpoints.
 */
export const COURSE_AVAILABILITY: Record<string, CourseAvailability> = {
  [LEVEL_1_ID]: "published",
  [LEVEL_2_ID]: "published",
  [LEVEL_2_RECORDED_ID]: "published",
  [SIX_MONTH_ID]: "interest_only",
};

export const COURSE_INTEREST_DETAILS: Record<string, { title: string; route: string }> = {
  [LEVEL_1_ID]: {
    title: "Just Prem – Sound of Devotion · Level 1 · Awakening",
    route: "/sound-of-devotion/recorded-foundation",
  },
  [LEVEL_2_ID]: {
    title: "Just Prem – Sound of Devotion · Level 2 · Bhāva",
    route: "/sound-of-devotion/level-2",
  },
  [SIX_MONTH_ID]: {
    title: "Six months of sādhanā · The small circle",
    route: "/sound-of-devotion/six-month-immersion",
  },
};

export function isCourseComingSoon(courseId: string) {
  return COURSE_AVAILABILITY[courseId] === "coming_soon";
}

/** Level 2 can be bought and also takes names for the next circle. */
export function acceptsCourseInterest(courseId: string) {
  return courseId === LEVEL_2_ID || isCourseComingSoon(courseId) || COURSE_AVAILABILITY[courseId] === "interest_only";
}
