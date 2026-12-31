import { BOOK_ID, isCourseProduct, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";

/**
 * Level 1, with its digital book, is a gift:
 * - with Level 2, whichever option of Level 2 it is, also when a code or loves are used;
 * - with a harmonium at its full price. A code or loves take the place of that gift.
 */
const LEVEL_2_IDS = [LEVEL_2_ID, "level-2-recorded"];
const isLevel2 = (id: string) => LEVEL_2_IDS.includes(id);
/** A private lesson is no course product, but it is no harmonium either. */
const isHarmonium = (id: string) => !isCourseProduct(id) && id !== "live-lesson";

export type Level1Gift = "level2" | "harmonium" | null;

/** Why Level 1 is a gift in this order, or null. `reduced` means that a code or loves are used. */
export function level1Gift(lines: { id: string }[], reduced: boolean): Level1Gift {
  if (lines.some(({ id }) => isLevel2(id))) return "level2";
  return !reduced && lines.some(({ id }) => isHarmonium(id)) ? "harmonium" : null;
}

/** The lines to pay: what comes as a gift is not charged. */
export function linesToPay<T extends { id: string }>(lines: T[], reduced: boolean): T[] {
  return level1Gift(lines, reduced) ? lines.filter(({ id }) => id !== LEVEL_1_ID && id !== BOOK_ID) : lines;
}

/** When an order opens its courses, Level 2 brings Level 1 with it. */
export function addLevel1OfLevel2(courses: Map<string, string>) {
  if (!courses.has(LEVEL_1_ID) && [...courses.keys()].some(isLevel2)) courses.set(LEVEL_1_ID, "paid");
}
