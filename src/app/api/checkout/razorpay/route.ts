import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { requirePayableOrder, updateCheckoutPayment } from "@/lib/checkoutConsent";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to create the Razorpay order.";
}

function getRazorpayClient() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret || keyId.includes("placeholder") || keySecret.includes("placeholder")) {
    throw new Error("Razorpay is not configured. Add valid Razorpay API keys to the server environment.");
  }

  if (!/^rzp_(test|live)_/.test(keyId)) {
    throw new Error("The Razorpay key ID must be a Razorpay key beginning with rzp_test_ or rzp_live_.");
  }

  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export async function POST(request: Request) {
  try {
    const { consentId: acceptedId } = (await request.json()) as { consentId?: string };
    const { consentId, total, snapshot } = await requirePayableOrder(acceptedId, "razorpay");
    const currency = (process.env.RAZORPAY_CURRENCY || "EUR").toUpperCase();

    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new Error("RAZORPAY_CURRENCY must be a three-letter currency code.");
    }

    const order = await getRazorpayClient().orders.create({
      amount: Math.round(total * 100),
      currency,
      receipt: `jp_${crypto.randomUUID().replaceAll("-", "").slice(0, 32)}`,
      notes: { item_count: String(snapshot.items.length), coupon_code: snapshot.couponCode || "", consent_id: consentId },
    });
    await updateCheckoutPayment(consentId, { provider: "razorpay", status: "awaiting_payment", reference: order.id });

    return NextResponse.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Razorpay order creation error:", error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
