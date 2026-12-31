/** How long an order takes to ship, counted from the day the payment arrives. */
export const SHIPPING_DAYS = { inStock: "7 to 15 days", onDemand: "30 to 45 days" };

/** One short line for a harmonium in a list or an order. */
export const shippingLine = (onDemand: boolean) =>
  onDemand ? `Made on demand. Ships ${SHIPPING_DAYS.onDemand} after payment.` : `In stock. Ships ${SHIPPING_DAYS.inStock} after payment.`;
