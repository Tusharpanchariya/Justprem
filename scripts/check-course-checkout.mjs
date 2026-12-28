import assert from "node:assert/strict";
import { courseQuote, paymentDefaults, displayPrice } from "../src/lib/academy/courseCheckout.ts";

for (const method of ["razorpay", "paypal", "wise", "upi"]) {
  const quote = courseQuote(paymentDefaults, method, 54, 0);
  const upi = method === "upi";
  assert.equal(quote.total, upi ? 5400 : 54);
  assert.equal(quote.currency, upi ? "INR" : "EUR");
  assert.equal(displayPrice(quote.total, quote.currency), upi ? "₹5,400" : "€54");
  assert.equal(courseQuote(paymentDefaults, method, 54, 27).total, quote.total / 2);
  assert.equal(courseQuote(paymentDefaults, method, 54, 54).total, 0);
}
const custom = { ...paymentDefaults, paypalEUR: 57.5, upiINR: 5500 };
assert.equal(courseQuote(custom, "paypal", 54, 0).total, 57.5);
assert.equal(courseQuote(custom, "razorpay", 54, 0).total, 54);
assert.equal(courseQuote(custom, "upi", 54, 0).total, 5500);
console.log("PASS: Level 1 prices, currencies, independent settings and discounts.");
