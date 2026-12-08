import { NextRequest, NextResponse } from "next/server";
import { sendOrderConfirmationOnce } from "@/lib/orderConfirmation";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { consentId, paymentId, paymentMethod, forceResend } = (await req.json()) as {
      consentId?: string;
      paymentId?: string;
      paymentMethod?: string;
      forceResend?: boolean;
    };

    if (!paymentId || !consentId || !["razorpay", "paypal", "wise"].includes(paymentMethod || "")) {
      return NextResponse.json({ error: "A valid order reference and payment method are required." }, { status: 400 });
    }

    const result = await sendOrderConfirmationOnce({
      consentId,
      paymentId,
      paymentMethod: paymentMethod as "razorpay" | "paypal" | "wise",
      forceResend: Boolean(forceResend),
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Order email error:", error);
    const message = error instanceof Error ? error.message : "Failed to process order email";
    const status = message.includes("matched") || message.includes("accepted") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
