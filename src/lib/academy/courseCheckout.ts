import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";
export const DIGITAL_POLICY_VERSION = "digital-2026-12-28";
export const DIGITAL_TERMS =
  "I agree to personal access to the digital content in this order on up to two devices. I request immediate access. I will not share my login or redistribute the materials.";
export const paymentDefaults = {
  upiINR: 5400,
  paypalEUR: 54,
  wiseUrl: "https://wise.com/pay/r/lw_kgbTJn2OdBuk",
};
/** The short order number a buyer writes in a bank transfer. */
export const transferCode = (orderId: string) => "JP-" + orderId.replace(/-/g, "").slice(0, 8).toUpperCase();
export type CourseMethod = "razorpay" | "upi" | "wise" | "paypal";
/** The UPI and PayPal prices in the settings were written for this course price. */
const SETTINGS_PRICE_EUR = COURSES[LEVEL_1_ID].offerPriceEUR;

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
      ? Math.round(settings.upiINR * share)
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
export function displayPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
