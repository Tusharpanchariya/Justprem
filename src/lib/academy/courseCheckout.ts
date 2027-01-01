import { formatEUR, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID, SIX_MONTH_ID } from "@/lib/coursePricing";
/** Change this whenever the words below or the page /course-terms change. */
export const DIGITAL_POLICY_VERSION = "digital-2026-12-31";
/** Still valid for an order that was accepted just before the words changed. */
export const PREVIOUS_DIGITAL_POLICY_VERSION = "digital-2026-12-29";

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
  wiseUrl: "https://wise.com/pay/r/lw_kgbTJn2OdBuk",
};
/** A UPI ID such as name@bank, or the ten digits of an Indian mobile number. */
export const UPI_ID = /^(?:[A-Za-z0-9][A-Za-z0-9._-]{1,255}@[A-Za-z][A-Za-z0-9]{1,63}|[6-9][0-9]{9})$/;
/** Opens the UPI app on a phone with the amount and the order number filled in. A mobile number has no such link: the buyer types it. */
export const upiLink = (upiTo: string, amountINR: number, code: string) =>
  upiTo.includes("@") ? `upi://pay?pa=${upiTo}&pn=${encodeURIComponent("Vitthal Prem Travels")}&am=${amountINR.toFixed(2)}&cu=INR&tn=${encodeURIComponent(code)}` : null;
/** The short order number a buyer writes in a bank transfer. */
export const transferCode = (orderId: string) => "JP-" + orderId.replace(/-/g, "").slice(0, 8).toUpperCase();
/** Card payments by Razorpay are off until Abhishek has checked them with a real card. UPI for India, also by Razorpay, stays on. */
export const CARD_PAYMENTS_ENABLED = false;
/** The ways to pay in euros. The first one is chosen when the page opens. */
export const EURO_METHODS: CourseMethod[] = [...(CARD_PAYMENTS_ENABLED ? ["razorpay" as const] : []), "wise", "paypal"];
export type CourseMethod = "razorpay" | "upi" | "wise" | "paypal";
/** The courses with a price in rupees. Only visitors in India who pay by UPI get it. */
export const hasRupeePrice = (courseId: string) => [LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID].includes(courseId);

/** The India prices, counted in the euros they came from: 50 rupees for each. They stay when a price in euros changes. */
const INDIA_BASE: Record<string, { offer: number; main: number }> = {
  [LEVEL_1_ID]: { offer: 54, main: 108 },
  [LEVEL_2_ID]: { offer: 425, main: 650 },
  [LEVEL_2_RECORDED_ID]: { offer: 300, main: 300 },
  [SIX_MONTH_ID]: { offer: 2000, main: 2000 },
};

/** The price of a course in rupees. The setting is the price of Level 1 during the offer, and every other price keeps the same proportion to it. */
export const rupeesFor = (upiINR: number, courseId: string, offer: boolean) =>
  Math.round((upiINR * INDIA_BASE[courseId][offer ? "offer" : "main"]) / INDIA_BASE[LEVEL_1_ID].offer);

/** Vercel tells from the internet address in which country a visitor is. The browser cannot set this itself. */
export const visitorInIndia = (request: Request) => request.headers.get("x-vercel-ip-country") === "IN";

/** Every way of paying costs the same, only UPI has its own price in rupees for India. */
export function courseQuote(
  settings: { upiINR: number },
  method: string,
  base: number,
  discount: number,
  offerActive: boolean,
  courseId: string = LEVEL_1_ID,
) {
  const subtotal = method === "upi" ? rupeesFor(settings.upiINR, courseId, offerActive) : base;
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
/** Exact amounts: €283.33, but ₹10,625 in the Indian way of writing. */
export const formatMoney = (amount: number, currency = "EUR") => (currency === "INR" ? displayPrice(amount, currency) : formatEUR(amount));
export function displayPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
