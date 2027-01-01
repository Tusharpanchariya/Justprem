import { displayPrice, transferCode } from "@/lib/academy/courseCheckout";
import { courseTitle } from "@/lib/academy/courseHome";
import { transferEmail } from "@/lib/academy/transferEmail";
import { academyMail } from "@/lib/academyMail";
import { getAcademySettings } from "@/lib/academySettings";
import { requireCheckoutConsent } from "@/lib/checkoutConsent";
import { isLevel2, LEVEL_1_ID, level2IsLive, level2OpensText } from "@/lib/coursePricing";
import { createInvoicePdf } from "@/lib/invoice";
import { getCoursePrice } from "@/lib/livePrices";
import { getLivePrices } from "@/lib/livePricesServer";
import { sendTransactionalEmails } from "@/lib/mailer";
import { buildOrderDetailsFromConsent } from "@/lib/orderConfirmation";
import { siteUrl } from "@/lib/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { courseWiseUrl } from "@/lib/wiseLinks";

type Consent = Parameters<typeof buildOrderDetailsFromConsent>[0];
type Mark = "transferMailAt" | "transferReportedAt";

/** Writes one mark on the order. Only the first caller gets the order back, so every email goes out once. */
async function claim(consentId: string, mark: Mark) {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const consent = (await requireCheckoutConsent(consentId, false)) as unknown as Consent & { currency: string };
  const order = consent.checkout_orders;
  const { data } = await admin
    .from("checkout_orders")
    .update({ order_snapshot: { ...order.order_snapshot, [mark]: new Date().toISOString() } })
    .eq("id", order.id)
    .eq("payment_status", "awaiting_payment")
    .is(`order_snapshot->>${mark}`, null)
    .select("id")
    .maybeSingle();
  if (!data) return null;
  const release = async () => {
    const { data: row } = await admin.from("checkout_orders").select("order_snapshot").eq("id", order.id).single();
    if (row) await admin.from("checkout_orders").update({ order_snapshot: { ...row.order_snapshot, [mark]: null } }).eq("id", order.id);
  };
  return { consent, order, release, amount: displayPrice(Number(consent.order_total), consent.currency) };
}

type Claimed = NonNullable<Awaited<ReturnType<typeof claim>>>;

async function teamMails({ order, amount }: Claimed, reported: boolean) {
  const { studentRecipients } = await getAcademySettings();
  const name = order.customer_snapshot.name || order.customer_email;
  const upi = Boolean(order.order_snapshot.upiTo);
  const way = upi ? "UPI" : "Wise";
  const place = upi ? "your UPI account" : "Wise";
  return studentRecipients.map((to) =>
    academyMail({
      to,
      signed: false,
      subject: (reported ? `${name} says the ${way} payment is done, ${amount}` : `New course order by ${way}: ${name}, ${amount}`).replace(/[\r\n]+/g, " "),
      heading: reported ? `Please look in ${place}` : "A new course order",
      paragraphs: [
        reported
          ? `The buyer pressed “I have paid”. When the money is in ${place}, press the button below. The course opens and the buyer gets the welcome email.`
          : `The buyer chose ${way}. The order is saved and the course is still closed. When the money is in ${place}, press the button below. The course opens and the buyer gets the welcome email.`,
        [
          `Name: ${name}`,
          `Email: ${order.customer_email}`,
          `Country: ${order.customer_snapshot.country || order.country_code}`,
          `Course: ${order.order_snapshot.items.map((item) => courseTitle(item.id)).join(", ")}`,
          `Amount: ${amount}`,
          `Order number: ${transferCode(order.id)}`,
        ].join("\n"),
      ],
      button: { label: "Open this order", url: `${siteUrl()}/admin/students#order-${order.id}` },
    }),
  );
}

/** Right after "Continue to Wise" or "Continue to UPI": the buyer gets the steps by email, and the team sees the order. */
export async function sendTransferMails(consentId: string) {
  try {
    const claimed = await claim(consentId, "transferMailAt");
    if (!claimed) return;
    const { consent, order, amount, release } = claimed;
    const { upiTo } = order.order_snapshot;
    const { wiseUrl } = await getAcademySettings();
    const invoice = createInvoicePdf(buildOrderDetailsFromConsent(consent, consentId, upiTo ? "upi" : "wise"));
    const buyer = transferEmail({
      to: order.customer_email,
      name: order.customer_snapshot.name,
      course: order.order_snapshot.items.map((item) => courseTitle(item.id)).join(", "),
      opens: !level2IsLive(Date.now()) && order.order_snapshot.items.some((item) => isLevel2(item.id)) ? level2OpensText(order.order_snapshot.items.map((item) => item.id)) : null,
      amount,
      code: transferCode(order.id),
      upiTo,
      wiseUrl: upiTo ? null : courseWiseUrl(order.order_snapshot.items, Number(consent.order_total), wiseUrl, getCoursePrice(LEVEL_1_ID, await getLivePrices()).offerPriceEUR),
      attachments: [{ filename: invoice.filename, content: invoice.content, contentType: "application/pdf" }],
    });
    const sent = await sendTransactionalEmails([buyer, ...(await teamMails(claimed, false))]);
    if (!sent.ok) console.error("Transfer emails:", sent.errors);
    if (!sent.results[0]?.delivered) await release();
  } catch (error) {
    console.error("Transfer emails:", error);
  }
}

/** The buyer pressed "I have paid". */
export async function reportTransfer(consentId: string) {
  try {
    await sendTransferMails(consentId);
    const claimed = await claim(consentId, "transferReportedAt");
    if (!claimed) return;
    const sent = await sendTransactionalEmails(await teamMails(claimed, true));
    if (!sent.ok) console.error("Transfer report:", sent.errors);
  } catch (error) {
    console.error("Transfer report:", error);
  }
}
