import { LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";

/**
 * Wise links always ask for one fixed amount, so each fits exactly one order. Every other amount is paid with the bank details.
 * Level 1: the link in the admin settings asks for the offer price. The link for the full price of €108 is in this list,
 * so the checkout changes to it by itself when the offer ends. Use only a reusable link without an end date.
 * Level 2: the link for the offer price of €450. The full price of €850 has no link yet, so then only the bank details show.
 */
const WISE_LINKS: { courseId: string; amountEUR: number; url: string }[] = [
  { courseId: LEVEL_1_ID, amountEUR: 108, url: "https://wise.com/pay/r/iKfxQcl-g8_4Tiw" },
  { courseId: LEVEL_2_ID, amountEUR: 450, url: "https://wise.com/pay/r/1n1ICrgE8Sn0yQA" },
];

export function wiseLinkFor(items: { id?: string; quantity: number }[], totalEUR: number) {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  return WISE_LINKS.find((link) => link.courseId === items[0].id && link.amountEUR === totalEUR)?.url ?? null;
}

/**
 * The link for an order of Level 1: the one made for this amount, or the one from the admin settings, which asks for the offer price.
 * Null for every other amount, such as with a discount code: a link would ask for too much, so the bank details are shown.
 */
export const courseWiseUrl = (items: { id?: string; quantity: number }[], totalEUR: number, settingsUrl: string, offerPriceEUR: number) =>
  wiseLinkFor(items, totalEUR) ?? (totalEUR === offerPriceEUR ? settingsUrl : null);
