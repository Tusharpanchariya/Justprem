import { shippingLine } from "@/lib/shippingTime";
import { collaborationEmail } from "@/lib/collaborationEmail";
import { wiseLinkFor } from "@/lib/wiseLinks";
import { escapeHtml } from "@/lib/escapeHtml";
import path from "path";
import { readFile } from "fs/promises";
import { siteUrl } from "@/lib/siteUrl";
import { isLevel2, isTaught, level2IsLive, lessonPack, level2OpensText, LIVE_LESSON_ID } from "@/lib/coursePricing";
import { createInvoicePdf } from "@/lib/invoice";
import {
  resolveAdminEmail,
  sendTransactionalEmails,
  type MailAttachment,
  type TransactionalMessage,
} from "@/lib/mailer";

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  priceEUR: number;
  /** The crossed-out price, when bought at the offer price. */
  mainPriceEUR?: number;
  /** Empty for a course. */
  onDemand?: boolean;
  image?: string;
}

export interface OrderDetails {
  email: string;
  phone: string;
  name: string;
  address: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
  items: OrderItem[];
  cartTotal: number;
  /** EUR when empty. */
  currency?: string;
  paymentId: string;
  /** The order number a buyer writes on a bank transfer. Our program finds the order by it. */
  transferCode?: string;
  paymentMethod: string;
  couponCode?: string;
  discount?: number;
  deliveryFee?: number;
  paypalFee?: number;
  policyVersion?: string;
  /** The exact words about the course that the buyer agreed to. The law asks us to repeat them in writing. */
  acceptedCourseTerms?: string;
  referralCode?: string;
  /** Set when this order pays one part of a course. */
  installment?: { part: number; of: number; next?: { amount: number; day: string; url: string } };
  /** Ordered with a collaboration code. */
  collaboration?: boolean;
}

const moneyIn = (currency = "EUR") => (amount: number) => `${currency} ${amount.toFixed(2)}`;

function invoiceNumber(paymentId: string) {
  return `JP-${paymentId.replace(/[^a-z0-9]/gi, "").slice(-16).toUpperCase() || "ORDER"}`;
}

function createCustomerEmail(details: OrderDetails, adminEmail: string, hasBanner: boolean) {
  const safe = (value: string) => escapeHtml(value);
  const isPending = details.paymentMethod === "wise";
  const money = moneyIn(details.currency);
  const items = details.items
    .map(
      (item) =>
        `<tr><td style="padding:14px 0;border-bottom:1px solid #e7e0d5;color:#0e1b10;font-size:14px"><strong>${safe(item.name)}</strong><br><span style="color:#6d716d;font-size:12px">Quantity: ${item.quantity}${item.onDemand === undefined ? "" : `<br>${shippingLine(item.onDemand)}`}</span></td><td style="padding:14px 0;border-bottom:1px solid #e7e0d5;text-align:right;color:#0e1b10;font-size:14px">${item.mainPriceEUR ? `<s style="color:#8b8f8b">${money(item.mainPriceEUR * item.quantity)}</s> ` : ""}${money(item.priceEUR * item.quantity)}</td></tr>`,
    )
    .join("");
  const address = [
    details.name,
    details.address,
    [details.city, details.region, details.postalCode].filter(Boolean).join(", "),
    details.country,
    details.phone,
  ]
    .filter(Boolean)
    .map(safe)
    .join("<br>");
  const status = isPending ? "Payment details enclosed" : "Payment received";
  const deliveryRow = details.deliveryFee
    ? `<tr><td style="padding-top:12px;color:#0e1b10;font-size:14px">Delivery</td><td style="padding-top:12px;text-align:right;color:#0e1b10;font-size:14px">${money(details.deliveryFee)}</td></tr>`
    : "";
  const discountRow = details.discount
    ? `<tr><td style="padding-top:12px;color:#0e1b10;font-size:14px">Discount (${safe(details.couponCode || "COUPON")})</td><td style="padding-top:12px;text-align:right;color:#0e1b10;font-size:14px">-${money(details.discount)}</td></tr>`
    : "";
  const paypalFeeRow = details.paypalFee
    ? `<tr><td style="padding-top:12px;color:#0e1b10;font-size:14px">PayPal fee</td><td style="padding-top:12px;text-align:right;color:#0e1b10;font-size:14px">${money(details.paypalFee)}</td></tr>`
    : "";
  // A course is not shipped, so its email leaves out the harmonium, delivery and warranty lines.
  const courseOnly = details.items.length > 0 && details.items.every((item) => isTaught(item.id));
  const lesson = details.items.some((item) => item.id === LIVE_LESSON_ID);
  const pack = details.items.some((item) => lessonPack(item.id));
  const heading = pack ? "Your lessons are ready" : lesson ? "Your lesson is paid" : courseOnly ? "Your course order" : "A new instrument, a new journey.";
  const nextStep = isPending
    ? "Your order is reserved while we await your transfer."
    : details.installment && details.installment.part > 1
      ? `Installment ${details.installment.part} of ${details.installment.of} has arrived.${details.installment.next ? "" : " Your course is now fully paid."}`
    : lesson
      ? "A second email brings the time and the way to Zoom."
    : pack
      ? `Now choose your first time on <a href="${safe(`${siteUrl()}/student/live-classes?tab=book`)}" style="color:#0e1b10">your lessons page</a>.`
    : courseOnly
      ? !level2IsLive(Date.now()) && details.items.some((item) => isLevel2(item.id))
        ? `Your place in Level 2 is saved. ${level2OpensText(details.items.map((item) => item.id))} A second email brings your way in.`
        : "A second email brings the link that opens it."
      : `Your harmonium is now being prepared for its journey. ${details.items.some((item) => item.onDemand !== undefined) ? "You find the shipping time in the order summary below, and we" : "We"} write to you when it is on its way.`;
  const warranty = courseOnly
    ? ""
    : "<strong>Warranty:</strong> JustPrem includes a six-month commercial warranty for eligible manufacturing and workmanship defects. This is additional to statutory consumer guarantees. ";
  const wiseLink = isPending ? wiseLinkFor(details.items, details.cartTotal) : null;
  const termsUrl = "https://justpremstore.shop/";
  const courseTerms = details.items.some((item) => isTaught(item.id))
    ? `${details.acceptedCourseTerms ? `<strong>What you agreed to for your course:</strong> ${safe(details.acceptedCourseTerms)}<br/>` : ""}<a href="${termsUrl}course-terms" style="color:#0e1b10">Course terms and refund policy</a><br/>`
    : "";
  const harmoniumTerms = courseOnly
    ? ""
    : `<br/><a href="${termsUrl}harmonium-purchase-terms" style="color:#0e1b10">View purchase terms, delivery, returns, refunds and warranty policies</a>.`;
  const wiseBlock = isPending
    ? `<tr><td style="padding:22px 28px;background:#f4f0e8;border:1px solid #ddd3c4"><p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#0e1b10;text-transform:uppercase;letter-spacing:.08em">Wise bank transfer</p><p style="margin:0;color:#39423a;font-size:13px;line-height:1.65">If you have not paid yet, please transfer <strong>${money(details.cartTotal)}</strong> and use <strong>${safe(details.transferCode ?? details.paymentId)}</strong> as the payment reference.<br>${wiseLink ? `<a href="${wiseLink}" style="color:#0e1b10;font-weight:bold">Pay with this Wise link</a>, or use the bank details:<br>` : ""}<strong>Account:</strong> vitthal prem travels llp<br><strong>IBAN:</strong> BE75 9059 5938 2951 &nbsp; <strong>Swift/BIC:</strong> TRWIBEB1XXX</p></td></tr>`
    : "";
  const next = details.installment?.next;
  const installmentBlock = next
    ? `<tr><td style="padding:22px 28px;background:#f4f0e8;border:1px solid #ddd3c4"><p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#0e1b10;text-transform:uppercase;letter-spacing:.08em">Your next installment</p><p style="margin:0;color:#39423a;font-size:13px;line-height:1.65"><strong>${money(next.amount)}</strong> on <strong>${safe(next.day)}</strong>. Nothing is taken automatically. We send you a reminder before the date, and you can also pay earlier with <a href="${safe(next.url)}" style="color:#0e1b10">your payment link</a>.</p></td></tr>`
    : "";
  const bannerRow = hasBanner
    ? `<tr><td style="padding:24px 24px 0"><img src="cid:justprem-harmonium" alt="JustPrem Harmoniums" width="552" style="display:block;width:100%;height:auto" /></td></tr>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f0f1f5;font-family:Arial,Helvetica,sans-serif;color:#0e1b10"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:32px 16px"><table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff">${bannerRow}<tr><td style="padding:24px 28px 12px"><p style="margin:0 0 14px;font-family:Georgia,serif;font-size:23px;font-weight:bold;color:#0e1b10">${heading}</p><p style="margin:0;color:#39423a;font-size:15px;line-height:1.65">Thank you for choosing us as your companion on the path of sound and devotion. ${nextStep}</p></td></tr><tr><td style="padding:16px 28px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #bfc3c8;border-bottom:1px solid #bfc3c8"><tr><td style="padding:14px 0;font-size:12px;color:#5c615d;text-transform:uppercase;letter-spacing:.08em">Order reference</td><td style="padding:14px 0;text-align:right;font-family:monospace;font-size:12px;color:#0e1b10">${safe(details.transferCode ?? details.paymentId)}</td></tr><tr><td style="padding:0 0 14px;font-size:12px;color:#5c615d;text-transform:uppercase;letter-spacing:.08em">Status</td><td style="padding:0 0 14px;text-align:right;font-size:12px;font-weight:bold;color:#0e1b10">${status}</td></tr></table></td></tr><tr><td style="padding:8px 28px 22px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td colspan="2" style="padding-bottom:8px;font-size:12px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase">Order summary</td></tr>${items}${deliveryRow}${discountRow}${paypalFeeRow}<tr><td style="padding-top:16px;font-size:15px;font-weight:bold">${isPending ? "Total due" : "Total paid"}</td><td style="padding-top:16px;text-align:right;font-size:16px;font-weight:bold">${money(details.cartTotal)}</td></tr></table></td></tr><tr><td style="padding:0 28px 24px"><p style="margin:0 0 7px;font-size:12px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase">${courseOnly ? "Your details" : "Shipping address"}</p><p style="margin:0;color:#39423a;font-size:13px;line-height:1.6">${address}</p></td></tr>${wiseBlock}${installmentBlock}<tr><td style="padding:0 28px 18px;color:#39423a;font-size:12px;line-height:1.7">${warranty}${courseTerms}Policy version accepted: ${safe(details.policyVersion || "current")}${harmoniumTerms}</td></tr><tr><td style="padding:12px 28px 30px;text-align:center"><p style="margin:0;color:#5c615d;font-size:12px;line-height:1.6">Your formal invoice is attached to this email. For any questions, reply to this message or contact <a href="mailto:${safe(adminEmail)}" style="color:#0e1b10">${safe(adminEmail)}</a>.</p></td></tr></table></td></tr></table></body></html>`;
}

/** Sends the branded PDF invoice email to the customer and a complete copy to the admin. */
export async function sendOrderEmail(details: OrderDetails) {
  const invoice = createInvoicePdf(details);
  const adminEmail = resolveAdminEmail();

  let banner: Buffer | null = null;
  try {
    const bannerPath = path.join(
      process.cwd(),
      "invoice_details",
      "images",
      "cfc52b1889e0ebfd5174a6aeb75381c0.png",
    );
    banner = await readFile(bannerPath);
  } catch {
    banner = null;
  }

  const customerHtml = createCustomerEmail(details, adminEmail, Boolean(banner));
  const adminHtml = createCustomerEmail(details, adminEmail, false);
  const product = details.items.length > 0 && details.items.every((item) => isTaught(item.id)) ? "Course" : "Harmonium";
  const subject =
    details.paymentMethod === "wise"
      ? `Your JustPrem ${product} Order Is Reserved`
      : `Your JustPrem ${product} Order Is Confirmed`;

  const customerAttachments: MailAttachment[] = [
    { filename: invoice.filename, content: invoice.content, contentType: "application/pdf" },
  ];
  if (banner && !details.collaboration) {
    customerAttachments.push({
      filename: "justprem-harmonium.png",
      content: banner,
      contentType: "image/png",
      cid: "justprem-harmonium",
    });
  }

  const messages: TransactionalMessage[] = [
    details.collaboration ? { ...collaborationEmail(details), replyTo: adminEmail, attachments: customerAttachments } : {
      fromName: "JustPrem Harmoniums",
      to: details.email,
      replyTo: adminEmail,
      subject,
      html: customerHtml,
      text: `Thank you for your order. Reference: ${details.transferCode ?? details.paymentId}. Your invoice (${invoice.filename}) is attached.${details.installment?.next ? ` Your next installment is ${moneyIn(details.currency)(details.installment.next.amount)} on ${details.installment.next.day}: ${details.installment.next.url}` : ""}`,
      attachments: customerAttachments,
    },
    {
      fromName: "JustPrem Orders",
      to: adminEmail,
      replyTo: details.email,
      subject: `New order ${invoiceNumber(details.paymentId)} — ${moneyIn(details.currency)(details.cartTotal)}${details.referralCode ? ` (Ref: ${details.referralCode})` : ""}${details.collaboration ? " · Collaboration, pays later" : ""}`,
      html: adminHtml,
      text: `${details.collaboration ? "Collaboration: please prepare and send it now, the payment comes after delivery. " : ""}New order from ${details.name} (${details.email}). Payment method: ${details.paymentMethod.toUpperCase()}. Reference: ${details.transferCode ?? details.paymentId}.${details.referralCode ? ` Referral Code: ${details.referralCode}.` : ""}`,
      attachments: [{ filename: invoice.filename, content: invoice.content, contentType: "application/pdf" }],
    },
  ];

  const batch = await sendTransactionalEmails(messages);
  const customerRes = batch.results[0];
  const adminRes = batch.results[1];

  if (!adminRes?.delivered) {
    console.error("Admin order copy could not be sent:", adminRes?.errors.join("; ") || batch.errors.join("; "));
  }
  if (!customerRes?.delivered) {
    throw new Error(
      `Customer order email failed: ${customerRes?.errors.join("; ") || batch.errors.join("; ")}`,
    );
  }

  return {
    provider: batch.provider,
    customerEmailId: customerRes.messageId,
    adminEmailId: adminRes.messageId,
    adminDelivered: Boolean(adminRes?.delivered),
  };
}
