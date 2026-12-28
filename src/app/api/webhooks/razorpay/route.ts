import { NextResponse } from "next/server";
import { fulfilPayment, orderByPayment, refundOrder } from "@/lib/academy/orders";
import { razorpay, razorpayConsentId, signedByRazorpay } from "@/lib/payments/razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type RazorpayEvent = {
  event?: string;
  payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string; amount?: number; amount_refunded?: number } } };
};

/** Messages from Razorpay. They open the course even when the buyer closed the page too early. */
export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "RAZORPAY_WEBHOOK_SECRET is not set." }, { status: 503 });
  const content = await request.text();
  if (!signedByRazorpay(content, request.headers.get("x-razorpay-signature") ?? "", secret)) {
    return NextResponse.json({ error: "Unknown sender." }, { status: 401 });
  }

  try {
    const { event, payload } = JSON.parse(content) as RazorpayEvent;
    const payment = payload?.payment?.entity;
    if (!payment?.id) return NextResponse.json({ ok: true });

    if ((event === "payment.captured" || event === "order.paid") && payment.order_id) {
      // An order without our number was not made on this website.
      const consentId = await razorpayConsentId(razorpay().client, payment.order_id);
      if (consentId) await fulfilPayment({ consentId, provider: "razorpay", reference: payment.id });
    } else if (event === "refund.processed" && (payment.status === "refunded" || (payment.amount && payment.amount_refunded === payment.amount))) {
      const admin = createSupabaseAdminClient();
      const orderId = admin && (await orderByPayment(admin, "razorpay", payment.id));
      if (admin && orderId) await refundOrder(admin, orderId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Razorpay sends the message again after an error.
    console.error("Razorpay message:", error);
    return NextResponse.json({ error: "Not saved yet." }, { status: 500 });
  }
}
