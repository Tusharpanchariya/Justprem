import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { dkimSign } from "mailauth";
import { orderForNotice, readNotice, sameName, verifiedNotice, type Notice, type WaitingOrder } from "../src/lib/academy/wiseNotice";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "der" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const resolver = async () => [[`v=DKIM1; k=rsa; p=${publicKey.toString("base64")}`]];
const letter = (to = "connect@justprem.in", body = "Anna Test has sent you 54 EUR.") =>
  [`From: Wise <noreply@wise.com>`, `To: ${to}`, "Subject: You got paid by Anna Test", "Date: Mon, 28 Dec 2026 23:00:00 +0000", "Message-ID: <one@wise.com>", "MIME-Version: 1.0", "Content-Type: text/html; charset=utf-8", "", `<html><head><style>p{}</style></head><body><p>Hello Just Prem,</p><h1>${body}</h1><p>You should have the money in your account by today, December 28.</p><p>The reference is: JP-0F66A924 .</p></body></html>`, ""].join("\r\n");
const sign = async (mail: string, signingDomain = "wise.com") => {
  const { signatures } = await dkimSign(mail, { signatureData: [{ signingDomain, selector: "s1", privateKey }] } as unknown as Parameters<typeof dkimSign>[1]);
  return signatures + mail;
};

async function main() {
  const good = await verifiedNotice(await sign(letter()), resolver);
  assert.deepEqual(good && { ...good, date: good.date.toISOString() }, { id: "<one@wise.com>", date: "2026-12-28T23:00:00.000Z", payer: "Anna Test", amount: 54, currency: "EUR", reference: "JP-0F66A924" });
  assert.ok(await verifiedNotice((await sign(letter())).replace(/\r\n/g, "\n"), resolver), "line ends may change on the way");
  assert.equal(await verifiedNotice(letter(), resolver), null, "no signature");
  assert.equal(await verifiedNotice(await sign(letter(), "evil.com"), resolver), null, "another sender");
  assert.equal(await verifiedNotice(await sign(letter(), "notwise.com"), resolver), null, "a name that looks alike");
  assert.equal(await verifiedNotice((await sign(letter())).replace("54 EUR", "540 EUR"), resolver), null, "changed amount");
  assert.equal(await verifiedNotice(await sign(letter("someone@else.com")), resolver), null, "another mailbox");
  assert.equal(await verifiedNotice("To: connect@justprem.in\r\n" + (await sign(letter("someone@else.com"))), resolver), null, "a second To line");

  assert.deepEqual(readNotice("Wise. Your account for the world's money Hello Abhishek, sarah elizabeth drake has sent you 10,000 INR. You should have the money in your account by today, October 25. The reference is: Sarah . Want"), { payer: "sarah elizabeth drake", amount: 10000, currency: "INR", reference: "Sarah" });
  assert.equal(readNotice("Hello Abhishek, Yuliya Schreib has sent you 65,694.03 INR. You should")?.amount, 65694.03);
  assert.equal(readNotice("Your card is on its way."), null);

  assert.ok(sameName("HILL ANDREA M", "Andrea Hill"));
  assert.ok(sameName("Roman Roßkamp", "roman rosskamp"));
  assert.ok(!sameName("Andrea", "Andrea Hill"));
  assert.ok(!sameName("Andrea Hall", "Andrea Hill"));

  const order = (id: string, name: string, more: Partial<WaitingOrder> = {}) =>
    ({ id: `${id}-0000-4000-8000-000000000000`, customer_email: `${name.replace(/ /g, "")}@example.com`, customer_name: name, order_total: 54, currency: "EUR", created_at: "2026-12-28T22:00:00Z", order_snapshot: { items: [{ id: "recorded-bhakti-foundation" }] }, ...more }) as unknown as WaitingOrder;
  const notice = (more: Partial<Notice> = {}): Notice => ({ id: "x", date: new Date("2026-12-28T23:00:00Z"), payer: "Andrea Hill", amount: 54, currency: "EUR", reference: "", ...more });
  const andrea = order("0f66a924", "Andrea Hill"), ben = order("aaaaaaaa", "Ben Moss");
  assert.equal(orderForNotice(notice(), [andrea, ben]), andrea, "amount and name");
  assert.equal(orderForNotice(notice({ payer: "A Friend", reference: "jp 0f66a924 thanks" }), [andrea, ben]), andrea, "amount and order number");
  assert.equal(orderForNotice(notice({ amount: 50 }), [andrea]), null, "wrong amount");
  assert.equal(orderForNotice(notice({ currency: "USD" }), [andrea]), null, "wrong currency");
  assert.equal(orderForNotice(notice({ payer: "A Friend" }), [andrea]), null, "unknown payer");
  assert.equal(orderForNotice(notice(), [andrea, order("bbbbbbbb", "Andrea Hill", { customer_email: "other@example.com" })]), null, "two buyers with one name");
  assert.equal(orderForNotice(notice(), [andrea, order("cccccccc", "Andrea Hill", { created_at: "2026-12-28T22:30:00Z" })])?.id.slice(0, 8), "cccccccc", "the same buyer twice");
  assert.equal(orderForNotice(notice(), [order("dddddddd", "Andrea Hill", { created_at: "2026-12-29T22:30:00Z" })]), null, "ordered after the money came");
  assert.equal(orderForNotice(notice({ amount: 790 }), [order("eeeeeeee", "Andrea Hill", { order_total: 790, order_snapshot: { items: [{ id: "1" }] } as never })]), null, "a harmonium stays with the team");
  console.log("PASS: Wise payment emails, signatures and matching.");
}
void main();
