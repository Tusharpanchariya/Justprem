import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { dkimSign } from "mailauth";
import { orderForNotice, readNotice, sameName, verifiedNotice, type Notice, type WaitingOrder } from "../src/lib/academy/wiseNotice";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "der" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const resolver = async () => [[`v=DKIM1; k=rsa; p=${publicKey.toString("base64")}`]];
const letter = (to = "connect@justprem.in", body = "Anna Test has sent you 54 EUR.") =>
  [`From: Wise <noreply@wise.com>`, `To: ${to}`, "Subject: You got paid by Anna Test", "Date: Mon, 28 Dec 2026 23:00:00 +0000", "Message-ID: <one@wise.com>", "MIME-Version: 1.0", "Content-Type: text/html; charset=utf-8", "", `<html><head><style>p{}</style></head><body><p>Hello Just Prem,</p><h1>${body}</h1><p>You should have the money in your account by today, December 28.</p><p>The reference is: JP-1A2B3C4D .</p></body></html>`, ""].join("\r\n");
const sign = async (mail: string, signingDomain = "wise.com") => {
  const { signatures } = await dkimSign(mail, { signatureData: [{ signingDomain, selector: "s1", privateKey }] } as unknown as Parameters<typeof dkimSign>[1]);
  return signatures + mail;
};

async function main() {
  const good = await verifiedNotice(await sign(letter()), resolver);
  assert.deepEqual(good && { ...good, date: good.date.toISOString() }, { id: "<one@wise.com>", date: "2026-12-28T23:00:00.000Z", payer: "Anna Test", amount: 54, currency: "EUR", reference: "JP-1A2B3C4D" });
  assert.ok(await verifiedNotice((await sign(letter())).replace(/\r\n/g, "\n"), resolver), "line ends may change on the way");
  assert.equal(await verifiedNotice(letter(), resolver), null, "no signature");
  assert.equal(await verifiedNotice(await sign(letter(), "evil.com"), resolver), null, "another sender");
  assert.equal(await verifiedNotice(await sign(letter(), "notwise.com"), resolver), null, "a name that looks alike");
  assert.equal(await verifiedNotice((await sign(letter())).replace("54 EUR", "540 EUR"), resolver), null, "changed amount");
  assert.equal(await verifiedNotice(await sign(letter("someone@else.com")), resolver), null, "another mailbox");
  assert.equal(await verifiedNotice("To: connect@justprem.in\r\n" + (await sign(letter("someone@else.com"))), resolver), null, "a second To line");

  assert.deepEqual(readNotice("Wise. Your account for the world's money Hello Abhishek, berta anna test has sent you 10,000 INR. You should have the money in your account by today, October 25. The reference is: Berta . Want"), { payer: "berta anna test", amount: 10000, currency: "INR", reference: "Berta" });
  assert.equal(readNotice("Hello Abhishek, Dora Test has sent you 60,000.05 INR. You should")?.amount, 60000.05);
  const nowText = (sum = "54", again = sum, reference = "Reference: JP-1A2B3C4D ") => `This notification is for the business account of a company. Hello Team, You received ${sum} EUR from Anna Test. Download The money will be automatically converted to INR by the next business day. Payment details From: Anna Test Amount received: ${again} EUR ${reference}Transfer Number: #1234567890 Thanks, The Wise team`;
  assert.deepEqual(readNotice(nowText()), { payer: "Anna Test", amount: 54, currency: "EUR", reference: "JP-1A2B3C4D" }, "the email of December 2026");
  assert.deepEqual(readNotice(nowText("1,250.50", "1,250.50", "")), { payer: "Anna Test", amount: 1250.5, currency: "EUR", reference: "" });
  assert.equal(readNotice(nowText("54", "5")), null, "two amounts that differ");
  assert.equal(readNotice(nowText("1", "1", "Reference: Amount received: 54 EUR "))?.amount, 1, "an amount written into the message");
  assert.equal(readNotice("Hello Team, 5,000 INR is on its way to you. The rate was 1 EUR = 100 INR, and our fee was 4 EUR."), null, "the second email opens nothing");
  assert.equal(readNotice("Your card is on its way."), null);

  assert.ok(sameName("FIELD CLARA M", "Clara Field"));
  assert.ok(sameName("Emil Großtest", "emil grosstest"));
  assert.ok(!sameName("Clara", "Clara Field"));
  assert.ok(!sameName("Clara Fields", "Clara Field"));

  const order = (id: string, name: string, more: Partial<WaitingOrder> = {}) =>
    ({ id: `${id}-0000-4000-8000-000000000000`, customer_email: `${name.replace(/ /g, "")}@example.com`, customer_name: name, order_total: 54, currency: "EUR", created_at: "2026-12-28T22:00:00Z", order_snapshot: { items: [{ id: "recorded-bhakti-foundation" }] }, ...more }) as unknown as WaitingOrder;
  const notice = (more: Partial<Notice> = {}): Notice => ({ id: "x", date: new Date("2026-12-28T23:00:00Z"), payer: "Clara Field", amount: 54, currency: "EUR", reference: "", ...more });
  const andrea = order("1a2b3c4d", "Clara Field"), ben = order("aaaaaaaa", "Ben Moss");
  assert.equal(orderForNotice(notice(), [andrea, ben]), andrea, "amount and name");
  assert.equal(orderForNotice(notice({ payer: "A Friend", reference: "jp 1a2b3c4d thanks" }), [andrea, ben]), andrea, "amount and order number");
  const older = order("ffffffff", "Clara Field", { payment_reference: "9e8d7c6b-0000-4000-8000-000000000000" });
  assert.equal(orderForNotice(notice({ payer: "A Friend", reference: "9e8d7c6b-0000-4000-8000-000000000000" }), [older, ben]), older, "the number that was shown before");
  const spoken = order("12345678", "Clara Field", { order_total: 20, order_snapshot: { items: [{ id: "level-1-voice-es" }] } as never });
  assert.equal(orderForNotice(notice({ payer: "A Friend", amount: 20, reference: "JP-12345678" }), [andrea, spoken]), spoken, "a spoken language");
  assert.equal(orderForNotice(notice({ amount: 50 }), [andrea]), null, "wrong amount");
  assert.equal(orderForNotice(notice({ currency: "USD" }), [andrea]), null, "wrong currency");
  assert.equal(orderForNotice(notice({ payer: "A Friend" }), [andrea]), null, "unknown payer");
  assert.equal(orderForNotice(notice(), [andrea, order("bbbbbbbb", "Clara Field", { customer_email: "other@example.com" })]), null, "two buyers with one name");
  assert.equal(orderForNotice(notice(), [andrea, order("cccccccc", "Clara Field", { created_at: "2026-12-28T22:30:00Z" })])?.id.slice(0, 8), "cccccccc", "the same buyer twice");
  assert.equal(orderForNotice(notice(), [order("dddddddd", "Clara Field", { created_at: "2026-12-29T22:30:00Z" })]), null, "ordered after the money came");
  assert.equal(orderForNotice(notice({ amount: 790 }), [order("eeeeeeee", "Clara Field", { order_total: 790, order_snapshot: { items: [{ id: "1" }] } as never })]), null, "a harmonium stays with the team");
  console.log("PASS: Wise payment emails, signatures and matching.");
}
void main();
