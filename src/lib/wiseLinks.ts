import { LEVEL_1_ID } from "@/lib/coursePricing";

/**
 * Wise links always ask for one fixed amount, so each fits exactly one order. Every other amount is paid with the bank details.
 * Level 1: the link in the admin settings asks for the offer price. The link for the full price of €108 is in this list,
 * so the checkout changes to it by itself when the offer ends. Use only a reusable link without an end date.
 * Level 2 costs €450 and its link asked for €425. Add { courseId, amountEUR, url } when there is a new one.
 */
const WISE_LINKS: { courseId: string; amountEUR: number; url: string }[] = [
  { courseId: LEVEL_1_ID, amountEUR: 108, url: "https://wise.com/pay/r/iKfxQcl-g8_4Tiw" },
];

export function wiseLinkFor(items: { id?: string; quantity: number }[], totalEUR: number) {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  return WISE_LINKS.find((link) => link.courseId === items[0].id && link.amountEUR === totalEUR)?.url ?? null;
}

/** The link for an order of Level 1: the one made for this amount, or else the one from the admin settings. */
export const courseWiseUrl = (items: { id?: string; quantity: number }[], totalEUR: number, settingsUrl: string) =>
  wiseLinkFor(items, totalEUR) ?? settingsUrl;
