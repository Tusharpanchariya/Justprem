import { NextResponse } from "next/server";
import { openedAnswer } from "@/lib/academy/openedAnswer";
import { fulfilPayment } from "@/lib/academy/orders";
import { paypalRequest } from "@/lib/payments/paypal";

export const runtime = "nodejs";
export const maxDuration = 60;

type PayPalOrder = {
  status?: string;
  details?: Array<{ issue?: string; description?: string }>;
  purchase_units?: Array<{
    custom_id?: string;
    payments?: { captures?: Array<{ id?: string; status?: string }> };
  }>;
};

export async function POST(request: Request) {
  try {
    const { orderId } = (await request.json()) as { orderId?: string };
    if (!orderId || !/^[A-Z0-9]{10,30}$/i.test(orderId)) {
      return NextResponse.json({ error: "Invalid PayPal order." }, { status: 400 });
    }

    let { ok, data: order } = await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${orderId}/capture`, { method: "POST", body: {} });
    // The first answer got lost on the way, but the payment went through.
    if (!ok && order.details?.some((detail) => detail.issue === "ORDER_ALREADY_CAPTURED")) {
      ({ ok, data: order } = await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${orderId}`));
    }
    const unit = order.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    if (!ok || order.status !== "COMPLETED" || capture?.status !== "COMPLETED" || !capture.id) {
      throw new Error(order.details?.[0]?.description || "PayPal could not confirm the payment.");
    }

    // PayPal keeps our order number on the order itself; the answer to a payment may leave it out.
    const consentId = unit?.custom_id ?? (await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${orderId}`)).data.purchase_units?.[0]?.custom_id;
    const paid = await fulfilPayment({ consentId, provider: "paypal", reference: capture.id });
    return openedAnswer(request, paid, { paymentId: capture.id, consentId });
  } catch (error) {
    console.error("PayPal capture error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to capture the PayPal payment." }, { status: 500 });
  }
}
