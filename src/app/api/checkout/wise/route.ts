import { after, NextResponse } from "next/server";
import { reportTransfer } from "@/lib/academy/transferOrder";
import { transferCode } from "@/lib/academy/courseCheckout";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { checkRateLimit } from "@/lib/security/rateLimit";
import {
  requirePayableOrder,
  updateCheckoutPayment,
} from "@/lib/checkoutConsent";
import { sendOrderConfirmationOnce } from "@/lib/orderConfirmation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { consentId, reported } = await request.json();
    const { snapshot } = await requirePayableOrder(consentId, "wise");
    const foundation =
      snapshot.items.length === 1 && snapshot.items[0].id === LEVEL_1_ID;
    const upi = Boolean(snapshot.upiTo);
    if (foundation || upi) {
      if (reported !== true || (snapshot.method !== "wise" && !upi))
        throw Error("Confirm the transfer to continue.");
      if (
        !checkRateLimit(
          "wise:" +
            (request.headers.get("x-real-ip") ||
              request.headers.get("x-forwarded-for") ||
              "local"),
          10,
          3600000,
        ).allowed
      )
        throw Error("Please try again later.");
    }
    // A transfer opens nothing by itself: the team confirms it in admin first.
    const orderId = await updateCheckoutPayment(consentId, {
      provider: "wise",
      status: "awaiting_payment",
      reference: String(consentId || ""),
    });

    if (foundation || upi) {
      after(() => reportTransfer(String(consentId)));
      return NextResponse.json({ success: true, consentId });
    }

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
      emailError =
        err instanceof Error ? err.message : "Order email delivery failed";
      console.error("Wise order reservation email could not be sent:", err);
    }

    return NextResponse.json({
      success: true,
      consentId,
      code: transferCode(orderId),
      emailSent,
      emailError,
      payLater: snapshot.collaboration === true,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to reserve your order.",
      },
      { status: 400 },
    );
  }
}
