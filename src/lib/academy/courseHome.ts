import { BOOK_ID, COURSES, LEVEL_1_ID } from "@/lib/coursePricing";

/** Where a student lands after paying, using a code or opening the link in an email. */
export const courseHome = (courseId: string) =>
  courseId === LEVEL_1_ID ? `/student/courses/${LEVEL_1_ID}/lessons/1.1` : courseId === BOOK_ID ? "/student/resources" : "/student";

/** "Awakening, Level 1" */
export const courseTitle = (courseId: string) => {
  const course = COURSES[courseId];
  if (!course) return "Sound of Devotion";
  return courseId === BOOK_ID ? course.name : `${course.name}, ${course.level}`;
};

/** "Level 1 · Awakening", for the admin pages. */
export const courseLabel = (courseId: string) => {
  const course = COURSES[courseId];
  if (!course) return courseId;
  return courseId === BOOK_ID ? "Level One book" : `${course.level} · ${course.name}`;
};

export const COURSE_OPEN_TEXT = "Welcome. Your course is open, with our love.";
