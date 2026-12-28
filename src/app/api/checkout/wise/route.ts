import { NextResponse } from "next/server";
import { openOrder } from "@/lib/academy/orders";
import { openedAnswer } from "@/lib/academy/openedAnswer";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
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
    const { orderId, snapshot } = await requirePayableOrder(consentId, "wise");
    const foundation =
      snapshot.items.length === 1 && snapshot.items[0].id === LEVEL_1_ID;
    if (foundation) {
      if (reported !== true || snapshot.method !== "wise")
        throw Error("Confirm the Wise transfer to continue.");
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
      const db = createSupabaseAdminClient();
      if (!db) throw Error("The course service is unavailable.");
      const claim = await db
        .from("checkout_orders")
        .update({
          payment_status: "wise_review",
          payment_provider: "wise",
          payment_reference: consentId,
        })
        .eq("id", orderId)
        .eq("payment_status", "pending")
        .select("id")
        .single();
      if (claim.error)
        throw Error(
          "This transfer was already reported. Please check your email.",
        );
      const opened = await openOrder(db, orderId);
      if (!opened.length) throw Error("Contact the team with order " + orderId);
      return openedAnswer(
        request,
        { orderId, opened, emailSent: opened[0].emailSent, emailError: null },
        { success: true, consentId },
      );
    }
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
      emailError =
        err instanceof Error ? err.message : "Order email delivery failed";
      console.error("Wise order reservation email could not be sent:", err);
    }

    return NextResponse.json({
      success: true,
      consentId,
      emailSent,
      emailError,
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
