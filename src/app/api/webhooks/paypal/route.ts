import { NextResponse } from "next/server";
import { fulfilPayment, orderByPayment, refundOrder } from "@/lib/academy/orders";
import { paypalRequest } from "@/lib/payments/paypal";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type PayPalEvent = {
  event_type?: string;
  resource?: { id?: string; status?: string; custom_id?: string; links?: { rel?: string; href?: string }[] };
};

const header = (request: Request, name: string) => request.headers.get(`paypal-${name}`) ?? "";

/** PayPal checks its own signature for us. */
async function sentByPayPal(request: Request, webhookId: string, event: unknown) {
  const { ok, data } = await paypalRequest<{ verification_status?: string }>("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: header(request, "auth-algo"),
      cert_url: header(request, "cert-url"),
      transmission_id: header(request, "transmission-id"),
      transmission_sig: header(request, "transmission-sig"),
      transmission_time: header(request, "transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    },
  });
  return ok && data.verification_status === "SUCCESS";
}

/** Messages from PayPal. They open the course even when the buyer closed the page too early. */
export async function POST(request: Request) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!webhookId) return NextResponse.json({ error: "PAYPAL_WEBHOOK_ID is not set." }, { status: 503 });
  const event = (await request.json().catch(() => null)) as PayPalEvent | null;
  if (!event) return NextResponse.json({ error: "Empty message." }, { status: 400 });

  try {
    if (!(await sentByPayPal(request, webhookId, event))) return NextResponse.json({ error: "Unknown sender." }, { status: 401 });
    const { event_type: type, resource } = event;

    if (type === "PAYMENT.CAPTURE.COMPLETED" && resource?.id && resource.custom_id) {
      await fulfilPayment({ consentId: resource.custom_id, provider: "paypal", reference: resource.id });
    } else if (type === "PAYMENT.CAPTURE.REFUNDED" || type === "PAYMENT.CAPTURE.REVERSED") {
      // The message is about the refund; its "up" link leads to the payment. A refund of only a part closes nothing.
      const paymentId = resource?.links?.find((link) => link.rel === "up")?.href?.match(/\/captures\/([A-Z0-9]+)/i)?.[1] ?? (type === "PAYMENT.CAPTURE.REVERSED" ? resource?.id : undefined);
      const { data: payment } = paymentId ? await paypalRequest<{ status?: string }>(`/v2/payments/captures/${paymentId}`) : { data: null };
      const admin = createSupabaseAdminClient();
      if (admin && paymentId && (payment?.status === "REFUNDED" || type === "PAYMENT.CAPTURE.REVERSED")) {
        const orderId = await orderByPayment(admin, "paypal", paymentId);
        if (orderId) await refundOrder(admin, orderId);
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    // PayPal sends the message again after an error.
    console.error("PayPal message:", error);
    return NextResponse.json({ error: "Not saved yet." }, { status: 500 });
  }
}
