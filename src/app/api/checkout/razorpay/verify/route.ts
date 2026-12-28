import { NextResponse } from "next/server";
import { openedAnswer } from "@/lib/academy/openedAnswer";
import { fulfilPayment } from "@/lib/academy/orders";
import { razorpay, razorpayConsentId, signedByRazorpay } from "@/lib/payments/razorpay";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { orderId, paymentId, signature, consentId } = (await request.json()) as {
      orderId?: string;
      paymentId?: string;
      signature?: string;
      consentId?: string;
    };
    if (!orderId || !paymentId || !signature || !consentId) {
      return NextResponse.json({ error: "Missing Razorpay payment details." }, { status: 400 });
    }

    const { client, keySecret } = razorpay();
    if (!signedByRazorpay(`${orderId}|${paymentId}`, signature, keySecret)) {
      return NextResponse.json({ error: "Razorpay could not verify this payment." }, { status: 400 });
    }
    if ((await razorpayConsentId(client, orderId)) !== consentId) {
      return NextResponse.json({ error: "The payment does not match the accepted purchase terms." }, { status: 400 });
    }
    const payment = (await client.payments.fetch(paymentId)) as { status?: string };
    if (payment.status !== "captured") {
      return NextResponse.json({ error: "Payment is not captured yet. Please wait a moment and try again." }, { status: 409 });
    }

    const paid = await fulfilPayment({ consentId, provider: "razorpay", reference: paymentId });
    return openedAnswer(request, paid, { paymentId });
  } catch (error) {
    console.error("Razorpay payment verification error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to verify the Razorpay payment." }, { status: 500 });
  }
}
