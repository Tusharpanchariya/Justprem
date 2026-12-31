/**
 * Level 1 free with Level 2, or with a harmonium at its full price.
 * The real checkout code runs against a pretend database. Run: npx tsx scripts/check-bundles.ts
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";

const saved: Record<string, unknown>[] = [];
const server = createServer((request, response) => {
  const url = new URL(request.url!, "http://x");
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    const send = (value: unknown) => { response.writeHead(200, { "content-type": "application/json" }); response.end(JSON.stringify(value)); };
    if (url.pathname.endsWith("/rpc/create_checkout_consent")) { saved.push(JSON.parse(body)); return send("consent"); }
    if (url.pathname.endsWith("/coupons") && url.searchParams.get("code") === "eq.SAVE150") {
      return send({ code: "SAVE150", description: "150 off", percent_off: null, fixed_discount_eur: 150, is_active: true, expires_at: null, max_uses: null, product_id: null, collaboration: false });
    }
    if (url.pathname.endsWith("/coupons") && url.searchParams.get("code") === "eq.JADE100") {
      return send({ code: "JADE100", description: "100 off each harmonium", percent_off: null, fixed_discount_eur: 100, is_active: true, expires_at: null, max_uses: null, product_id: null, collaboration: false });
    }
    // One buyer already has Level 1.
    if (url.pathname.endsWith("/rpc/get_auth_user_status_by_email")) return send(body.includes("owner@example.com") ? [{ user_id: "owner", email_confirmed: true, has_password: true, providers: [] }] : []);
    if (url.pathname.endsWith("/course_enrollments") && url.searchParams.get("user_id") === "eq.owner") return send([{ id: "1", course_id: "recorded-bhakti-foundation" }]);
    send(url.pathname.includes("/auth/") ? { users: [] } : request.headers.accept?.includes("vnd.pgrst.object") ? null : []);
  });
});

async function main() {
  await new Promise<void>((done) => server.listen(0, done));
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${(server.address() as { port: number }).port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pretend", SUPABASE_SECRET_KEY: "pretend" });
  const { recordCheckoutConsent } = await import("../src/lib/checkoutConsent");
  const { coursesOfOrder } = await import("../src/lib/academy/orders");
  const { DIGITAL_POLICY_VERSION } = await import("../src/lib/academy/courseCheckout");
  const { HARMONIUM_POLICY_VERSION } = await import("../src/lib/harmoniumPurchasePolicies");
  const { level1Gift, withCouponPrice } = await import("../src/lib/bundles");
  const { voiceId } = await import("../src/lib/i18n/voices");
  const { getCoursePrice } = await import("../src/lib/livePrices");
  const L1 = "recorded-bhakti-foundation", LEVEL_2 = "2-months-bhakti-foundation", BOOK = "level-1-book", RECORDED = "level-2-recorded", VOICE = voiceId("fr"), LALITA = "4", SAFFRON = "8";
  const price = (id: string) => getCoursePrice(id).priceEUR;

  const order = async (ids: string[], more: Record<string, unknown> = {}) => {
    const digital = !ids.some((id) => [LALITA, SAFFRON].includes(id));
    await recordCheckoutConsent({ accepted: true, policyVersion: digital ? DIGITAL_POLICY_VERSION : HARMONIUM_POLICY_VERSION, countryCode: "FR", country: "France", email: "a@example.com", name: "Anna Test", paymentMethod: "wise", items: ids.map((id) => ({ id, quantity: 1 })), ...more });
    const row = saved.at(-1) as { p_order_total: number; p_order_snapshot: { items: { id: string }[]; level1Gift: string | null } };
    const snapshot = row.p_order_snapshot;
    return { total: row.p_order_total, gift: snapshot.level1Gift, opens: [...coursesOfOrder(snapshot.items, snapshot.level1Gift !== null).keys()].sort() };
  };
  const both = [LEVEL_2, L1].sort();

  assert.deepEqual(await order([LEVEL_2]), { total: price(LEVEL_2), gift: "level2", opens: both });
  assert.deepEqual(await order([LEVEL_2, L1]), { total: price(LEVEL_2), gift: "level2", opens: both }, "Level 1 in the cart is not charged");
  assert.deepEqual(await order([LEVEL_2, BOOK]), { total: price(LEVEL_2), gift: "level2", opens: both }, "the book is part of Level 1");
  assert.deepEqual(await order([LALITA]), { total: 850, gift: "harmonium", opens: [L1] });
  assert.deepEqual(await order([LALITA, L1]), { total: 850, gift: "harmonium", opens: [L1] });
  assert.deepEqual(await order([SAFFRON, LEVEL_2]), { total: 850 + price(LEVEL_2), gift: "level2", opens: both }, "Level 2 keeps its price beside a harmonium");
  assert.deepEqual(await order([LALITA], { couponCode: "SAVE150" }), { total: 700, gift: null, opens: [] }, "a code takes the place of the gift");
  assert.deepEqual(await order([LALITA, LEVEL_2], { couponCode: "SAVE150" }), { total: 700 + price(LEVEL_2), gift: "level2", opens: both });
  assert.deepEqual(await order([LALITA, L1], { couponCode: "SAVE150" }), { total: 700 + price(L1), gift: null, opens: [L1] });
  // JADE100 takes its amount off every harmonium, and nothing off a course. Delivery is 200 for the whole order.
  const jade = { couponCode: "JADE100" };
  assert.equal((await order([LALITA], jade)).total, 750);
  assert.equal((await order([LALITA, SAFFRON], jade)).total, 650 + 850 + 200 - 200, "two different harmoniums");
  assert.equal((await order([], { ...jade, policyVersion: HARMONIUM_POLICY_VERSION, items: [{ id: LALITA, quantity: 3 }] })).total, 3 * 650 + 200 - 300, "three of the same");
  assert.deepEqual(await order([LALITA, L1], jade), { total: 750 + price(L1), gift: null, opens: [L1] }, "a course beside it keeps its price");
  assert.deepEqual(await order([LALITA, LEVEL_2], jade), { total: 750 + price(LEVEL_2), gift: "level2", opens: both });
  await assert.rejects(order([L1], jade), /for our harmoniums/);
  assert.equal((await order([LALITA, SAFFRON], { couponCode: "SAVE150" })).total, 650 + 850 + 200 - 150, "other codes still count once");
  // After the offer Level 1 costs 108, but beside a harmonium bought with a coupon it stays 54.
  const today = Date.now;
  Date.now = () => Date.parse("2027-02-01T12:00:00Z");
  try {
    assert.equal(price(L1), 108);
    assert.deepEqual(await order([LALITA, L1], jade), { total: 804, gift: null, opens: [L1] }, "804 for both, also after the offer");
    const line = (saved.at(-1) as { p_order_snapshot: { items: { id: string; priceEUR: number; mainPriceEUR?: number }[] } }).p_order_snapshot.items.find(({ id }) => id === L1);
    assert.deepEqual([line?.priceEUR, line?.mainPriceEUR], [54, 108], "the course keeps its own line on the order");
    assert.deepEqual(await order([LALITA, L1]), { total: 850, gift: "harmonium", opens: [L1] }, "free at the full price");
    const alone = [{ id: L1, priceEUR: 108 }], beside = [{ id: LALITA, priceEUR: 650 }, ...alone];
    assert.deepEqual([withCouponPrice(alone, "coupon"), withCouponPrice(beside, undefined), withCouponPrice(beside, "loves")], [alone, beside, beside], "only a coupon beside a harmonium changes it");
    assert.equal((await order([LALITA, LEVEL_2], jade)).total, 750 + price(LEVEL_2), "Level 2 keeps its price");
  } finally { Date.now = today; }
  assert.deepEqual(await order([L1, BOOK]), { total: price(L1) + price(BOOK), gift: null, opens: [BOOK, L1].sort() }, "without a gift nothing changes");
  assert.deepEqual(await order([LEVEL_2, VOICE]), { total: price(LEVEL_2) + price(VOICE), gift: "level2", opens: [...both, VOICE].sort() }, "a spoken language fits the gift");
  await assert.rejects(order([LALITA, VOICE], { couponCode: "SAVE150" }), /addition to Level 1/, "without the gift the language would open nothing");
  assert.deepEqual(await order([RECORDED, L1]), { total: 300, gift: "level2", opens: [RECORDED, L1].sort() });
  assert.deepEqual(await order([LALITA, RECORDED]), { total: 1150, gift: "level2", opens: [RECORDED, L1].sort() });
  await assert.rejects(order([LEVEL_2, RECORDED]), /one of the two options/);
  const owner = { email: "owner@example.com" };
  assert.equal((await order([LEVEL_2], owner)).total, price(LEVEL_2), "an owner of Level 1 can buy Level 2");
  assert.equal((await order([LALITA, L1], owner)).total, 850, "the gift is not refused to an owner of Level 1");
  await assert.rejects(order([L1], { ...owner, shownTotal: price(L1), shownCurrency: "EUR" }), /already has this course/);
  for (const parts of [2, 3]) assert.deepEqual(await order([LEVEL_2, L1], { installments: parts }), { total: price(LEVEL_2) / parts, gift: "level2", opens: both }, "the first part opens both");
  assert.deepEqual(await order([RECORDED], { installments: 3 }), { total: 100, gift: "level2", opens: [RECORDED, L1].sort() });
  await assert.rejects(order([LALITA, LEVEL_2], { shownTotal: 1165 }), /price has changed/);
  assert.deepEqual([...coursesOfOrder([{ id: LALITA }]).keys()], [L1], "an order from before the bundles keeps its gift");
  assert.equal(level1Gift([{ id: "level-2-recorded" }], true), "level2", "the option without lessons brings it too");
  assert.deepEqual([...coursesOfOrder([{ id: "live-lesson" }]).keys()], [], "a private lesson brings no gifts");
  assert.equal(level1Gift([{ id: "live-lesson" }], false), null);
  console.log("All good");
  server.close();
}
main().catch((error) => { console.error(error); process.exit(1); });
