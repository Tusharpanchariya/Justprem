import { BOOK_ID, isLevel2, isTaught, LEVEL_1_ID } from "@/lib/coursePricing";

/**
 * Level 1, with its digital book, is a gift:
 * - with Level 2, whichever option of Level 2 it is, also when a code or loves are used;
 * - with a harmonium at its full price. A code or loves take the place of that gift.
 * Whoever buys a harmonium with a coupon like JADE100 can add Level 1 for EUR 54, also when its price is 108.
 */

/** A private lesson is no harmonium either. */
const isHarmonium = (id: string) => !isTaught(id);

export type Level1Gift = "level2" | "harmonium" | null;

/** Why Level 1 is a gift in this order, or null. `reduced` means that a code or loves are used. */
export function level1Gift(lines: { id: string }[], reduced: boolean): Level1Gift {
  if (lines.some(({ id }) => isLevel2(id))) return "level2";
  return !reduced && lines.some(({ id }) => isHarmonium(id)) ? "harmonium" : null;
}

/** What Level 1 costs beside a harmonium that is bought with a coupon. Not tied to the offer in the panel. */
export const LEVEL_1_WITH_COUPON_EUR = 54;

/** Gives Level 1 its price beside a harmonium bought with a coupon. A course code, loves and a cart without a harmonium change nothing. */
export function withCouponPrice<T extends { id: string; priceEUR: number }>(lines: T[], kind: string | undefined): T[] {
  if (kind !== "coupon" || !lines.some(({ id }) => isHarmonium(id))) return lines;
  return lines.map((line) => (line.id === LEVEL_1_ID && line.priceEUR > LEVEL_1_WITH_COUPON_EUR ? { ...line, priceEUR: LEVEL_1_WITH_COUPON_EUR, mainPriceEUR: line.priceEUR } : line));
}

/** The lines to pay: what comes as a gift is not charged. */
export function linesToPay<T extends { id: string }>(lines: T[], reduced: boolean): T[] {
  return level1Gift(lines, reduced) ? lines.filter(({ id }) => id !== LEVEL_1_ID && id !== BOOK_ID) : lines;
}

/** When an order opens its courses, Level 2 brings Level 1 with it. */
export function addLevel1OfLevel2(courses: Map<string, string>) {
  if (!courses.has(LEVEL_1_ID) && [...courses.keys()].some(isLevel2)) courses.set(LEVEL_1_ID, "paid");
}
