import { LEVEL_2_ID } from "@/lib/coursePricing";

/** Wise links always ask for one fixed amount, so each fits exactly one order. Every other amount is paid with the bank details. */
const WISE_LINKS = [{ courseId: LEVEL_2_ID as string, amountEUR: 425, url: "https://wise.com/pay/r/vkaaMIWPbe3Kd5Q" }];

export function wiseLinkFor(items: { id?: string; quantity: number }[], totalEUR: number) {
  if (items.length !== 1 || items[0].quantity !== 1) return null;
  return WISE_LINKS.find((link) => link.courseId === items[0].id && link.amountEUR === totalEUR)?.url ?? null;
}
