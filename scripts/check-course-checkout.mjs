import assert from "node:assert/strict";
import { courseQuote, rupeesFor, paymentDefaults, displayPrice } from "../src/lib/academy/courseCheckout.ts";

for (const method of ["razorpay", "paypal", "wise", "upi"]) {
  const quote = courseQuote(paymentDefaults, method, 54, 0, true);
  const upi = method === "upi";
  assert.equal(quote.total, upi ? 2700 : 54);
  assert.equal(quote.currency, upi ? "INR" : "EUR");
  assert.equal(displayPrice(quote.total, quote.currency), upi ? "₹2,700" : "€54");
  assert.equal(courseQuote(paymentDefaults, method, 54, 27, true).total, quote.total / 2);
  assert.equal(courseQuote(paymentDefaults, method, 54, 54, true).total, 0);
}
const custom = { ...paymentDefaults, upiINR: 5500 };
assert.equal(courseQuote(custom, "paypal", 54, 0, true).total, 54);
assert.equal(courseQuote(custom, "razorpay", 54, 0, true).total, 54);
assert.equal(courseQuote(custom, "upi", 54, 0, true).total, 5500);
for (const [id, offer, inr] of [["recorded-bhakti-foundation", true, 2700], ["recorded-bhakti-foundation", false, 5400], ["2-months-bhakti-foundation", true, 21250], ["2-months-bhakti-foundation", false, 42500], ["6-months-deep-immersion", false, 100000]]) assert.equal(rupeesFor(paymentDefaults.upiINR, id, offer), inr);
assert.equal(courseQuote(paymentDefaults, "upi", 450, 45, true, "2-months-bhakti-foundation").total, 19125);
console.log("PASS: Level 1 prices, currencies, independent settings and discounts.");
