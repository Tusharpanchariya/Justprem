import { createClient } from "@supabase/supabase-js";
import { transferCode } from "@/lib/academy/courseCheckout";
import { requireCheckoutConsent } from "@/lib/checkoutConsent";
import { sendOrderEmail, type OrderDetails } from "@/lib/email";
import { installmentDay, installmentDue, installmentPath, type InstallmentMark } from "@/lib/installments";
import { createInvoicePdf } from "@/lib/invoice";
import { siteUrl } from "@/lib/siteUrl";

type StoredOrderConsent = {
  order_id: string;
  order_total: number;
  policy_version: string;
  policy_snapshot?: { terms?: string } | null;
  checkout_orders: {
    id: string;
    customer_email: string;
    country_code: string;
    payment_status: string;
    payment_provider: string | null;
    payment_reference: string | null;
    order_snapshot: {
      items: Array<{ id: string; name: string; quantity: number; priceEUR: number; mainPriceEUR?: number; onDemand?: boolean }>;
      deliveryFee: number;
      subtotal?: number;
      currency?: string;
      discount: number;
      paypalFee?: number;
      upiTo?: string;
      couponCode?: string | null;
      referralCode?: string | null;
      installment?: InstallmentMark;
      collaboration?: true;
      invoiceEmailSentAt?: string;
      invoiceEmailClaimedAt?: string | null;
      invoiceEmailProvider?: string | null;
      invoiceEmailLastError?: string | null;
    };
    customer_snapshot: {
      name: string;
      phone: string;
      address: string;
      city: string;
      region: string;
      country: string;
      postalCode: string;
    };
  };
};

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function installmentNote(orderId: string, mark?: InstallmentMark): OrderDetails["installment"] {
  if (!mark) return undefined;
  const { part, of, amounts, startedAt, firstOrderId } = mark;
  const next = part < of ? { amount: amounts[part], day: installmentDay(installmentDue(startedAt, part + 1)), url: siteUrl() + installmentPath(firstOrderId ?? orderId) } : undefined;
  return { part, of, next };
}

export function buildOrderDetailsFromConsent(
  consent: StoredOrderConsent,
  paymentId: string,
  paymentMethod: string,
): OrderDetails {
  const order = consent.checkout_orders;
  const customer = order.customer_snapshot;
  const snapshot = order.order_snapshot;

  // The saved lines are in euros. An order in rupees has one course, and its price is the subtotal.
  const rupees = snapshot.currency === "INR";
  const items = (snapshot.items || []).map((item) => (rupees ? { ...item, priceEUR: snapshot.subtotal ?? Number(consent.order_total), mainPriceEUR: undefined } : item));

  return {
    email: order.customer_email,
    phone: customer.phone || "",
    name: customer.name || "",
    address: customer.address || "",
    city: customer.city || "",
    region: customer.region || "",
    country: customer.country || "",
    postalCode: customer.postalCode || "",
    items,
    currency: snapshot.currency,
    cartTotal: Number(consent.order_total),
    couponCode: snapshot.couponCode || undefined,
    discount: snapshot.discount || 0,
    deliveryFee: snapshot.deliveryFee || 0,
    paypalFee: snapshot.paypalFee || 0,
    paymentId,
    ...(["wise", "upi"].includes(paymentMethod) ? { transferCode: transferCode(order.id) } : {}),
    paymentMethod,
    policyVersion: consent.policy_version,
    acceptedCourseTerms: consent.policy_snapshot?.terms,
    referralCode: snapshot.referralCode ?? undefined,
    installment: installmentNote(order.id, snapshot.installment),
    collaboration: snapshot.collaboration,
  };
}

/**
 * Verifies order ownership & sends the customer + admin PDF invoice email idempotently.
 * Avoids duplicate sends across server payment capture (/paypal/capture, /razorpay/verify, /wise)
 * and client confirmation (/checkout/success), while allowing explicit forceResend.
 */
export async function sendOrderConfirmationOnce(params: {
  consentId: string;
  paymentId: string;
  paymentMethod: "wise" | "paypal" | "razorpay";
  forceResend?: boolean;
}) {
  const consent = (await requireCheckoutConsent(params.consentId, false)) as unknown as StoredOrderConsent;
  const order = consent.checkout_orders;

  if (params.paymentMethod === "wise") {
    if (order.payment_provider !== "wise" || order.payment_status !== "awaiting_payment") {
      throw new Error("The Wise order reservation could not be matched.");
    }
  } else if (
    order.payment_status !== "paid" ||
    order.payment_provider !== params.paymentMethod ||
    order.payment_reference !== params.paymentId
  ) {
    throw new Error("The payment could not be matched to this accepted order.");
  }

  if (!params.forceResend && order.order_snapshot?.invoiceEmailSentAt) {
    return {
      alreadySent: true,
      emailSent: true,
      provider: order.order_snapshot.invoiceEmailProvider ?? null,
    };
  }

  const orderDetails = buildOrderDetailsFromConsent(consent, params.paymentId, params.paymentMethod);
  const db = database();
  // The thank-you page and the payment company's message arrive almost together: only one of them sends the email.
  if (db && !params.forceResend) {
    const { data: claimed, error } = await db
      .from("checkout_orders")
      .update({ order_snapshot: { ...order.order_snapshot, invoiceEmailClaimedAt: new Date().toISOString() } })
      .eq("id", order.id)
      .is("order_snapshot->>invoiceEmailClaimedAt", null)
      .select("id")
      .maybeSingle();
    if (!error && !claimed) return { alreadySent: true, emailSent: true, provider: null };
  }

  try {
    const delivery = await sendOrderEmail(orderDetails);
    if (db) {
      await db
        .from("checkout_orders")
        .update({
          order_snapshot: {
            ...order.order_snapshot,
            invoiceEmailSentAt: new Date().toISOString(),
            invoiceEmailProvider: delivery.provider,
            invoiceEmailLastError: null,
          },
        })
        .eq("id", order.id);
    }

    return {
      alreadySent: false,
      emailSent: true,
      delivery,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Order email delivery failed";
    if (db) {
      await db
        .from("checkout_orders")
        .update({
          order_snapshot: {
            ...order.order_snapshot,
            invoiceEmailClaimedAt: null,
            invoiceEmailLastError: errMsg.slice(0, 400),
          },
        })
        .eq("id", order.id);
    }
    throw err;
  }
}

export async function generateVerifiedInvoicePdfForOrder(params: {
  consentId: string;
  paymentId: string;
  paymentMethod?: string | null;
}) {
  const consent = (await requireCheckoutConsent(params.consentId, false)) as unknown as StoredOrderConsent;
  const order = consent.checkout_orders;
  const method = params.paymentMethod || order.payment_provider || "wise";

  const matchesWise = method === "wise" && order.payment_provider === "wise" && params.paymentId === params.consentId;
  const matchesPaid =
    order.payment_status === "paid" &&
    order.payment_reference === params.paymentId &&
    (!params.paymentMethod || order.payment_provider === params.paymentMethod);

  if (!matchesWise && !matchesPaid) {
    throw new Error("Invoice download authorization failed for this order.");
  }

  const details = buildOrderDetailsFromConsent(consent, params.paymentId, method);
  return createInvoicePdf(details);
}
