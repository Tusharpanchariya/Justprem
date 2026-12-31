import type { SupabaseClient } from "@supabase/supabase-js";
import { dkimVerify, type DKIMVerifyOptions } from "mailauth";
import PostalMime from "postal-mime";
import { transferCode } from "@/lib/academy/courseCheckout";
import { confirmBankTransfer } from "@/lib/academy/orders";
import { academyMail } from "@/lib/academyMail";
import { getAcademySettings } from "@/lib/academySettings";
import type { OrderSnapshot } from "@/lib/checkoutConsent";
import { isCourseProduct } from "@/lib/coursePricing";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";

export type Notice = { id: string; date: Date; payer: string; amount: number; currency: string; reference: string };

/** What a "… just paid you" email says (or the older "You got paid by …"), or null for any other email. */
export function readNotice(words: string): Pick<Notice, "payer" | "amount" | "currency" | "reference"> | null {
  const text = words.replace(/[\s\u00a0\u034f\u200b-\u200d]+/g, " ");
  // Since December 2026: "You received 54 EUR from Anna Test. … Amount received: 54 EUR Reference: 123456 Transfer Number: #1234567890"
  const now = text.match(/You received ([\d.,]*\d) ([A-Z]{3}) from (.{1,120}?)\. .*?Payment details From: .*? Amount received: ([\d.,]*\d) ([A-Z]{3})\b(.*?)Transfer Number: ?#\d+/);
  if (now) {
    const amount = Number(now[1].replace(/,/g, ""));
    if (!(amount > 0) || now[1] !== now[4] || now[2] !== now[5]) return null;
    return { payer: now[3].trim(), amount, currency: now[2], reference: (now[6].match(/Reference: (.{1,140}?) ?$/)?.[1] ?? "").trim() };
  }
  const found = text.match(/([^.!?]{2,120}?) (?:has sent you|sent you|has paid you|paid you) ([\d.,]*\d) ?([A-Z]{3})\b/);
  if (!found) return null;
  const amount = Number(found[2].replace(/,/g, ""));
  if (!(amount > 0)) return null;
  return {
    payer: found[1].replace(/^.*Hello [^,]{1,80}, /, "").trim(),
    amount,
    currency: found[3],
    reference: text.match(/The reference is: ?(.{1,140}?) ?\.(?: |$)/)?.[1] ?? "",
  };
}

/** Checks Wise's own signature on the email, so a copied or invented email opens nothing. */
export async function verifiedNotice(raw: string, resolver?: DKIMVerifyOptions["resolver"]): Promise<Notice | null> {
  const message = raw.replace(/\r?\n/g, "\r\n");
  // A second "To" line above the signed one would slip past the signature.
  const headers = message.split("\r\n\r\n", 1)[0];
  if (["from", "to", "subject", "date", "message-id"].some((name) => headers.match(new RegExp(`^${name}[ \\t]*:`, "gim"))?.length !== 1)) return null;
  const { results } = await dkimVerify(Buffer.from(message, "utf8"), resolver ? { resolver } : {});
  const signed = results.some(
    ({ status, signingDomain, signingHeaders }) =>
      status?.result === "pass" &&
      /(^|\.)wise\.com$/i.test(signingDomain ?? "") &&
      ["from", "to", "subject"].every((name) => signingHeaders?.keys?.toLowerCase().split(/\s*:\s*/).includes(name)),
  );
  if (!signed) return null;
  const mail = await PostalMime.parse(message);
  const toTeam = (mail.to ?? []).some((entry) => entry.address?.toLowerCase() === TEAM_EMAIL);
  if (!toTeam || !/(^|[@.])wise\.com$/i.test(mail.from?.address ?? "") || !mail.messageId || !mail.date) return null;
  const html = (mail.html ?? "").replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "’");
  const read = readNotice(html) ?? readNotice(mail.text ?? "");
  return read && { id: mail.messageId, date: new Date(mail.date), ...read };
}

const wordsOf = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase().split(/[^\p{L}]+/u).filter((word) => word.length > 1);

/** "TEST ANNA M" is Anna Test. One word alone is never enough. */
export function sameName(one: string, other: string) {
  const [short, long] = [wordsOf(one), wordsOf(other)].sort((a, b) => a.length - b.length);
  return short.length > 1 && short.every((word) => long.includes(word));
}

export type WaitingOrder = { id: string; customer_email: string; customer_name: string | null; order_total: number; currency: string; order_snapshot: OrderSnapshot & { wiseNotice?: string }; created_at: string; /** The number that was shown before 31 December 2026. */ payment_reference?: string | null };

/** The one order this money belongs to. Null when the amount, the buyer or the reference leaves any doubt. */
export function orderForNotice(notice: Notice, orders: WaitingOrder[]) {
  const reference = notice.reference.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const fits = orders.filter(
    (order) =>
      order.order_snapshot.items.every((item) => isCourseProduct(item.id)) &&
      order.currency === notice.currency &&
      Math.abs(Number(order.order_total) - notice.amount) < 0.005 &&
      Date.parse(order.created_at) < notice.date.getTime() + 60_000,
  );
  const byCode = fits.filter((order) => [order.id, order.payment_reference].some((id) => id && reference.includes(transferCode(id).slice(3))));
  const chosen = byCode.length ? byCode : fits.filter((order) => sameName(notice.payer, order.customer_name ?? ""));
  // The same buyer may have started twice for the same course; two different buyers are for the team.
  const same = new Set(chosen.map((order) => `${order.customer_email.toLowerCase()} ${order.order_snapshot.items.map((item) => item.id).sort()}`));
  return same.size === 1 ? chosen.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] : null;
}

/** Money arrived in Wise: opens the matching course, or asks the team. */
export async function handleNotice(admin: SupabaseClient, notice: Notice) {
  const { count } = await admin.from("checkout_orders").select("id", { head: true, count: "exact" }).eq("order_snapshot->>wiseNotice", notice.id);
  if (count) return "done" as const;

  const { data, error } = await admin
    .from("checkout_orders")
    .select("id,customer_email,customer_name,order_total,currency,order_snapshot,created_at,payment_reference")
    .eq("payment_provider", "wise")
    .eq("payment_status", "awaiting_payment")
    .gte("created_at", new Date(notice.date.getTime() - 14 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  const orders = data as WaitingOrder[];
  const order = orderForNotice(notice, orders);
  if (order) {
    const { error: unsaved } = await admin.from("checkout_orders").update({ order_snapshot: { ...order.order_snapshot, wiseNotice: notice.id } }).eq("id", order.id);
    if (unsaved) throw new Error(unsaved.message);
    await confirmBankTransfer(admin, order.id);
    return "opened" as const;
  }

  const near = orders.filter((entry) => Math.abs(Number(entry.order_total) - notice.amount) < 0.005 || sameName(notice.payer, entry.customer_name ?? "")).slice(0, 5);
  const { studentRecipients } = await getAcademySettings();
  const sent = await sendTransactionalEmails(
    studentRecipients.map((to) =>
      academyMail({
        to,
        signed: false,
        subject: `Money in Wise, please check: ${notice.payer}, ${notice.amount} ${notice.currency}`.replace(/[\r\n]+/g, " "),
        heading: "Which order is this?",
        paragraphs: [
          "Wise says that money has come. I found no order that fits without doubt, so nothing was opened.",
          [`From: ${notice.payer}`, `Amount: ${notice.amount} ${notice.currency}`, `Message: ${notice.reference || "none"}`].join("\n"),
          near.length ? "It may be one of these:\n" + near.map((entry) => `${entry.customer_name ?? entry.customer_email}, ${entry.order_total} ${entry.currency}, ${transferCode(entry.id)}`).join("\n") : "No open order has this amount or this name.",
        ],
        button: { label: "Open Students", url: `${siteUrl()}/admin/students` },
      }),
    ),
  );
  if (!sent.ok) throw new Error("The team email was not delivered.");
  return "team" as const;
}
