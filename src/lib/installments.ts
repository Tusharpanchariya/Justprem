import { formatMoney, rupeesFor } from "@/lib/academy/courseCheckout";
import { isLevel2 } from "@/lib/coursePricing";

/** Both options of Level 2 can be paid in 2 or 3 monthly parts, without any extra cost. The buyer chooses, and the amounts follow the live price. */
export const hasInstallments = (courseId: string) => isLevel2(courseId);
export const INSTALLMENT_CHOICES = [2, 3];
/** The first part is paid today, each next one 30 days after the one before. */
export const DAYS_BETWEEN_INSTALLMENTS = 30;

/** Saved on every order that is one part of a course. */
export type InstallmentMark = {
  part: number;
  of: number;
  /** All parts. They stay as agreed on the first day, whatever the price does later. */
  amounts: number[];
  /** Only on the parts in rupees. All later parts are in rupees too, and paid by UPI. */
  currency?: "INR";
  /** The day of the first part. The other days are counted from here. */
  startedAt: string;
  /** Only on the later parts: the order of the first one. */
  firstOrderId?: string;
  /** Only on the first part: the last reminder that went out, such as "2-soon". */
  reminded?: string | null;
};

/** Equal parts in whole cents, or in whole rupees with 1 for `units`. The last one takes what is left. */
export function splitAmount(total: number, parts: number, units = 100) {
  const cents = Math.round(total * units);
  const each = Math.floor(cents / parts);
  return Array.from({ length: parts }, (_, index) => (index === parts - 1 ? cents - each * (parts - 1) : each) / units);
}

export const installmentsOf = (priceEUR: number, count: number) => splitAmount(priceEUR, count);

export const rupeeInstallmentsOf = (upiINR: number, courseId: string, offerActive: boolean, count: number) => splitAmount(rupeesFor(upiINR, courseId, offerActive), count, 1);

export const installmentDue = (startedAt: string | number, part: number) =>
  new Date(new Date(startedAt).getTime() + (part - 1) * DAYS_BETWEEN_INSTALLMENTS * 86_400_000);

export const installmentDay = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

export const installmentName = (orderName: string, part: number, of: number) => `${orderName}, installment ${part} of ${of}`;

/** What the buyer agrees to on top of the normal terms. Shown at checkout and saved with the order. */
export function installmentTerms(amounts: number[], startedAt: string | number, currency?: string) {
  const later = amounts.slice(1).map((amount, index) => `${formatMoney(amount, currency)} on ${installmentDay(installmentDue(startedAt, index + 2))}`);
  return `I pay ${formatMoney(amounts[0], currency)} today and ${later.join(" and ")}. Nothing is taken automatically: I get an email with a payment link before each date.`;
}

/** The page where the later parts are paid. */
export const installmentPath = (firstOrderId: string) => `/sound-of-devotion/installments/${firstOrderId}`;
