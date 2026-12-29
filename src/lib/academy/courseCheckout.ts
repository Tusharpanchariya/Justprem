import { COURSES, formatEUR, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
/** Change this whenever the words below or the page /course-terms change. */
export const DIGITAL_POLICY_VERSION = "digital-2026-12-29";
/** Still valid for an order that was accepted just before the words changed. */
export const PREVIOUS_DIGITAL_POLICY_VERSION = "digital-2026-12-28";

/**
 * What the buyer agrees to at checkout. It is saved with the order and repeated in the order email.
 * In the EU and the UK the 14-day right to withdraw ends for recorded content only with this consent and confirmation.
 * A course with live lessons keeps that right, so its words are different.
 */
export function digitalTerms(courseIds: string[]) {
  const live = courseIds.includes(LEVEL_2_ID);
  const refund = live
    ? "I ask you to start straight away. If I live in the EU or the UK, I can withdraw within 14 days and then pay for what I have already received. Otherwise the course is not refunded once it is open."
    : "I ask you to open it straight away, and I understand that I lose my 14-day right of withdrawal once it is open. After that it is not refunded.";
  return `I have read and accept the Course Terms & Refund Policy. My access is personal, on up to two devices, and I will not share my login or the materials. ${refund}`;
}
export const paymentDefaults = {
  /** Half the price, for India: 50 rupees for each euro of the course price. */
  upiINR: 2700,
  paypalEUR: 54,
  wiseUrl: "https://wise.com/pay/r/lw_kgbTJn2OdBuk",
};
/** The short order number a buyer writes in a bank transfer. */
export const transferCode = (orderId: string) => "JP-" + orderId.replace(/-/g, "").slice(0, 8).toUpperCase();
export type CourseMethod = "razorpay" | "upi" | "wise" | "paypal";
/** The UPI and PayPal prices in the settings were written for this course price. */
const SETTINGS_PRICE_EUR = COURSES[LEVEL_1_ID].offerPriceEUR;

/** The courses with a price in rupees. Only visitors in India who pay by UPI get it. */
export const hasRupeePrice = (courseId: string) => courseId === LEVEL_1_ID || courseId === LEVEL_2_ID;

/** What a price in euros is in rupees. The setting is the price of Level 1 during the offer, and every other price keeps the same proportion. */
export const rupeesFor = (upiINR: number, priceEUR: number) => Math.round((upiINR * priceEUR) / SETTINGS_PRICE_EUR);

/** Vercel tells from the internet address in which country a visitor is. The browser cannot set this itself. */
export const visitorInIndia = (request: Request) => request.headers.get("x-vercel-ip-country") === "IN";

/** UPI follows the course price. The PayPal price belongs to the offer: once it has ended, PayPal costs the main price. */
export function courseQuote(
  settings: typeof paymentDefaults,
  method: string,
  base: number,
  discount: number,
  offerActive: boolean,
) {
  const share = base / SETTINGS_PRICE_EUR;
  const subtotal =
    method === "upi"
      ? rupeesFor(settings.upiINR, base)
      : method === "paypal" && offerActive
        ? share === 1
          ? settings.paypalEUR
          : Math.round(settings.paypalEUR * share)
        : base;
  const reduction =
    base > 0
      ? Math.min(
          subtotal,
          Math.round(((subtotal * discount) / base) * 100) / 100,
        )
      : 0;
  return {
    subtotal,
    discount: reduction,
    total: Math.round((subtotal - reduction) * 100) / 100,
    currency: method === "upi" ? "INR" : "EUR",
  };
}
/** Exact amounts: €212.50, but ₹10,625 in the Indian way of writing. */
export const formatMoney = (amount: number, currency = "EUR") => (currency === "INR" ? displayPrice(amount, currency) : formatEUR(amount));
export function displayPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
