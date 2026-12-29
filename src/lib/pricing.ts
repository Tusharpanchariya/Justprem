import { mockHarmoniums } from "@/lib/data/mockProducts";
import { isCourseProduct, PAYPAL_COURSE_FEE_ENABLED, PAYPAL_COURSE_FEE_PERCENT } from "@/lib/coursePricing";

export type PricedCartItem = {
  id?: string;
  priceEUR: number;
  quantity: number;
};

/** Only one of them at a time: a coupon of the shop, a course code, or loves. */
export type OrderDiscount = {
  kind: "coupon" | "code" | "loves";
  code: string | null;
  description: string;
  discount: number;
  /** A course code belongs to one course, everything else to the whole order. */
  courseId?: string;
  loves?: number;
  /** Someone who shares the harmonium with others: pays after it has arrived and gets an email of their own. */
  collaboration?: true;
};

export const DELIVERY_FEE_EUR = 200;

/** The EUR 650 harmoniums of the shop. Delivery stays with the instrument, also when the owner changes its price. */
const DELIVERY_IDS = new Set<string>(mockHarmoniums.filter(({ priceEUR }) => priceEUR === 650).map(({ id }) => id));

/** One EUR 200 delivery fee for an order with one of them. */
export function getDeliveryFee(items: PricedCartItem[]) {
  return items.some((item) => item.id && DELIVERY_IDS.has(item.id) && item.quantity > 0) ? DELIVERY_FEE_EUR : 0;
}

const toCents = (amount: number) => Math.round(amount * 100) / 100;
const sum = (items: PricedCartItem[]) => items.reduce((total, item) => total + item.priceEUR * item.quantity, 0);

/** The extra for paying the courses of an order with PayPal, on what they cost after the discount. */
export function getPayPalFee(
  items: PricedCartItem[],
  applied?: Pick<OrderDiscount, "discount" | "courseId"> | null,
  paymentMethod?: string,
  enabled: boolean = PAYPAL_COURSE_FEE_ENABLED,
) {
  if (!enabled || paymentMethod !== "paypal") return 0;
  const subtotal = sum(items);
  const courses = sum(items.filter((item) => item.id && isCourseProduct(item.id)));
  if (!courses) return 0;
  const discount = applied?.discount ?? 0;
  const paid = courses - (applied?.courseId ? discount : discount * (courses / subtotal));
  return toCents((Math.max(0, paid) * PAYPAL_COURSE_FEE_PERCENT) / 100);
}

export function calculateOrderPricing(items: PricedCartItem[], applied: OrderDiscount | null = null, paymentMethod?: string) {
  const subtotal = sum(items);
  const deliveryFee = getDeliveryFee(items);
  const paypalFee = getPayPalFee(items, applied, paymentMethod);
  const total = toCents(Math.max(0, subtotal + deliveryFee - (applied?.discount || 0)) + paypalFee);

  return { subtotal, discount: applied?.discount ?? 0, deliveryFee, paypalFee, total };
}

/** An order with a collaboration code always counts for this person. */
export const COLLABORATION_REFERRAL = "Shoorasena Das";
