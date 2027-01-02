import { LEVEL_2_ID, level2IsLive } from "@/lib/coursePricing";

/**
 * The lessons of Level 2 live in the database (course_modules and lessons, course "2-months-bhakti-foundation").
 * Lesson ids are shared by all courses, so a Level 2 lesson is "l2-1.1" and its module "l2-module-1".
 * Its video is full/en/l2-01.01.mp4 in the video storage.
 */
const LEVEL_2_LESSON = /^l2-([1-9])\.([1-9]|[1-9]\d)$/;

export const isLevel2Lesson = (lessonId: string) => LEVEL_2_LESSON.test(lessonId);

/** "l2-1.2" is the file l2-01.02. */
export const level2VideoFile = (lessonId: string) => {
  const [, mod, lesson] = LEVEL_2_LESSON.exec(lessonId) ?? [];
  return mod ? `l2-${mod.padStart(2, "0")}.${lesson.padStart(2, "0")}` : null;
};

/** The team looks at Level 2 before the students do. */
export const isLevel2Team = (ctx: { roles: string[] }, courseId: string) => courseId === LEVEL_2_ID && ctx.roles.includes("admin");

/**
 * May this person see the lessons of this course now? Level 2 opens on its day. Before it only the team sees the lessons,
 * also without having bought them, to look at everything first. The storage function asks the same questions again.
 */
export function lessonsOpenFor(ctx: { roles: string[]; isEnrolledInCourse: (courseId: string) => boolean }, courseId: string, now = Date.now()) {
  if (courseId !== LEVEL_2_ID) return ctx.isEnrolledInCourse(courseId);
  return isLevel2Team(ctx, courseId) || (level2IsLive(now) && ctx.isEnrolledInCourse(courseId));
}
