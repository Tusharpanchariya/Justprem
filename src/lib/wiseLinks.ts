/**
 * Wise links always ask for one fixed amount, so each fits exactly one order. Every other amount is paid with the bank details.
 * Empty for now: Level 2 costs €450 and its link asked for €425. Add { courseId, amountEUR, url } when there is a new one.
 */
const WISE_LINKS: { courseId: string; amountEUR: number; url: string }[] = [];

export function wiseLinkFor(items: { id?: string; quantity: number }[], totalEUR: number) {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  return WISE_LINKS.find((link) => link.courseId === items[0].id && link.amountEUR === totalEUR)?.url ?? null;
}
