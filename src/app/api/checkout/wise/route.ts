import { NextResponse } from "next/server";
import { updateCheckoutPayment } from "@/lib/checkoutConsent";
import { sendOrderConfirmationOnce } from "@/lib/orderConfirmation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { consentId } = (await request.json()) as { consentId?: string };
    await updateCheckoutPayment(consentId, {
      provider: "wise",
      status: "awaiting_payment",
      reference: String(consentId || ""),
    });

    let emailSent = false;
    let emailError: string | null = null;
    try {
      await sendOrderConfirmationOnce({
        consentId: String(consentId || ""),
        paymentId: String(consentId || ""),
        paymentMethod: "wise",
      });
      emailSent = true;
    } catch (err) {
      emailError = err instanceof Error ? err.message : "Order email delivery failed";
      console.error("Wise order reservation email could not be sent:", err);
    }

    return NextResponse.json({ success: true, consentId, emailSent, emailError });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to reserve your order." },
      { status: 400 },
    );
  }
}
