import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";
export const DIGITAL_POLICY_VERSION = "digital-2026-12-28";
export const DIGITAL_TERMS =
  "I agree to personal access to the digital content in this order on up to two devices. I request immediate access. I will not share my login or redistribute the materials.";
export const paymentDefaults = {
  upiINR: 5400,
  paypalEUR: 54,
  wiseUrl: "https://wise.com/pay/r/lw_kgbTJn2OdBuk",
};
export type CourseMethod = "razorpay" | "upi" | "wise" | "paypal";
/** The UPI and PayPal prices in the settings belong to the offer. Once the offer has ended, both go back to the main price. */
export function courseQuote(
  settings: typeof paymentDefaults,
  method: string,
  base: number,
  discount: number,
) {
  const { mainPriceEUR, offerPriceEUR } = COURSES[LEVEL_1_ID];
  const offerEnded = base >= mainPriceEUR;
  const subtotal =
    method === "upi"
      ? offerEnded
        ? Math.round((settings.upiINR * mainPriceEUR) / offerPriceEUR)
        : settings.upiINR
      : method === "paypal" && !offerEnded
        ? settings.paypalEUR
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
export function displayPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
