export type CourseAvailability = "coming_soon" | "published";

/**
 * Re-enable the original pages and enrollment by changing a course to "published".
 * Keep this source of truth shared by routes, course cards and registration endpoints.
 */
export const COURSE_AVAILABILITY: Record<string, CourseAvailability> = {
  "recorded-bhakti-foundation": "coming_soon",
  "2-months-bhakti-foundation": "coming_soon",
};

export const COURSE_INTEREST_DETAILS: Record<string, { title: string; route: string }> = {
  "recorded-bhakti-foundation": {
    title: "Just Prem – Sound of Devotion · Level 1 (108 Suro Course)",
    route: "/sound-of-devotion/recorded-foundation",
  },
  "2-months-bhakti-foundation": {
    title: "Just Prem – Sound of Devotion · Level 2 (€850 Course)",
    route: "/sound-of-devotion/level-2",
  },
};

export function isCourseComingSoon(courseId: string) {
  return COURSE_AVAILABILITY[courseId] === "coming_soon";
}
