import { applyCoupon } from "@/lib/coupons";
import { isCourseProduct, PAYPAL_COURSE_FEE_ENABLED, PAYPAL_COURSE_FEE_PERCENT } from "@/lib/coursePricing";

export type PricedCartItem = {
  id?: string;
  priceEUR: number;
  quantity: number;
};

export const DELIVERY_FEE_EUR = 200;

/** A single EUR 200 delivery fee applies when the order contains a EUR 650 harmonium. */
export function getDeliveryFee(items: PricedCartItem[]) {
  return items.some((item) => item.priceEUR === 650 && item.quantity > 0) ? DELIVERY_FEE_EUR : 0;
}

const toCents = (amount: number) => Math.round(amount * 100) / 100;
const sum = (items: PricedCartItem[]) => items.reduce((total, item) => total + item.priceEUR * item.quantity, 0);

/** The extra for paying the courses of an order with PayPal, on what they cost after the coupon. */
export function getPayPalFee(
  items: PricedCartItem[],
  discount = 0,
  paymentMethod?: string,
  enabled: boolean = PAYPAL_COURSE_FEE_ENABLED,
) {
  if (!enabled || paymentMethod !== "paypal") return 0;
  const subtotal = sum(items);
  const courses = sum(items.filter((item) => item.id && isCourseProduct(item.id)));
  if (!courses) return 0;
  const paid = courses - discount * (courses / subtotal);
  return toCents((paid * PAYPAL_COURSE_FEE_PERCENT) / 100);
}

export function calculateOrderPricing(items: PricedCartItem[], couponCode?: string, paymentMethod?: string) {
  const subtotal = sum(items);
  const coupon = applyCoupon(couponCode, subtotal);
  const deliveryFee = getDeliveryFee(items);
  const paypalFee = getPayPalFee(items, coupon?.discount, paymentMethod);
  const total = toCents(Math.max(0, subtotal + deliveryFee - (coupon?.discount || 0)) + paypalFee);

  return { subtotal, coupon, deliveryFee, paypalFee, total };
}
