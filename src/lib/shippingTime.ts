import { mockHarmoniums } from "@/lib/data/mockProducts";

/** How long an order takes to ship, counted from the day the payment arrives. */
export const SHIPPING_DAYS = { inStock: "7 to 15 days", onDemand: "30 to 45 days" };

const isOnDemand = (availability: string) => availability !== "IN_STOCK";

/** One short line for a harmonium in a list, by its id in this shop. Empty for a course. */
export function shippingLine(productId: string) {
  const product = mockHarmoniums.find(({ id }) => id === productId);
  if (!product) return null;
  return isOnDemand(product.availability)
    ? `Made on demand. Ships ${SHIPPING_DAYS.onDemand} after payment.`
    : `In stock. Ships ${SHIPPING_DAYS.inStock} after payment.`;
}
