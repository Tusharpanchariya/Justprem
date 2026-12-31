import assert from "node:assert/strict";
import { courseQuote, digitalTerms, rupeesFor, paymentDefaults, displayPrice } from "../src/lib/academy/courseCheckout.ts";
import { hasIncludedLessons, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID, opensCourse } from "../src/lib/coursePricing.ts";
import { CODE_PRICES, getCoursePrice, pricesFromRows } from "../src/lib/livePrices.ts";
import { installmentsOf, rupeeInstallmentsOf } from "../src/lib/installments.ts";
import { wiseLinkFor } from "../src/lib/wiseLinks.ts";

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
for (const [id, offer, inr] of [["recorded-bhakti-foundation", true, 2700], ["recorded-bhakti-foundation", false, 5400], ["2-months-bhakti-foundation", true, 21250], ["2-months-bhakti-foundation", false, 32500], ["level-2-recorded", false, 15000], ["6-months-deep-immersion", false, 100000]]) assert.equal(rupeesFor(paymentDefaults.upiINR, id, offer), inr);
assert.equal(courseQuote(paymentDefaults, "upi", 450, 45, true, "2-months-bhakti-foundation").total, 19125);

// Level 2 has two options: the same course, and only one of them has the live lessons.
const during = Date.parse("2027-01-05T12:00:00Z"), after = Date.parse("2027-01-11T12:00:00Z");
assert.equal(getCoursePrice(LEVEL_2_RECORDED_ID, CODE_PRICES, during).priceEUR, 300);
assert.equal(getCoursePrice(LEVEL_2_RECORDED_ID, CODE_PRICES, after).priceEUR, 300);
assert.equal(getCoursePrice(LEVEL_2_ID, CODE_PRICES, during).priceEUR, 450);
assert.equal(getCoursePrice(LEVEL_2_ID, CODE_PRICES, after).priceEUR, 650);
const changed = pricesFromRows([], [{ id: LEVEL_2_RECORDED_ID, price_eur: 300, main_price_eur: 350, offer_until: "2027-01-10" }], []);
assert.equal(getCoursePrice(LEVEL_2_RECORDED_ID, changed, during).priceEUR, 300);
assert.equal(getCoursePrice(LEVEL_2_RECORDED_ID, changed, after).priceEUR, 350);
for (const id of [LEVEL_2_ID, LEVEL_2_RECORDED_ID]) assert.ok(opensCourse([id], LEVEL_2_ID) && !opensCourse([id], LEVEL_1_ID));
assert.ok(!opensCourse([LEVEL_1_ID], LEVEL_2_ID));
assert.ok(hasIncludedLessons([LEVEL_2_ID]) && !hasIncludedLessons([LEVEL_2_RECORDED_ID]));
assert.ok(digitalTerms([LEVEL_2_ID]).includes("withdraw within 14 days") && digitalTerms([LEVEL_2_RECORDED_ID]).includes("lose my 14-day right"));
assert.equal(wiseLinkFor([{ id: LEVEL_2_RECORDED_ID, quantity: 1 }], 300), null);
assert.deepEqual([installmentsOf(300, 2), installmentsOf(300, 3), installmentsOf(450, 2), installmentsOf(450, 3)], [[150, 150], [100, 100, 100], [225, 225], [150, 150, 150]]);
assert.deepEqual(installmentsOf(650, 3), [216.66, 216.66, 216.68]);
assert.deepEqual(rupeeInstallmentsOf(2700, LEVEL_2_RECORDED_ID, false, 3), [5000, 5000, 5000]);
assert.equal(rupeeInstallmentsOf(2700, LEVEL_2_ID, true, 3).reduce((sum, amount) => sum + amount), 21250);
console.log("PASS: Level 1 prices, currencies, independent settings and discounts.");
