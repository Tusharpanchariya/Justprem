import { after, NextResponse } from "next/server";
import { visitorInIndia } from "@/lib/academy/courseCheckout";
import { sendTransferMails } from "@/lib/academy/transferOrder";
import { recordCheckoutConsent, updateCheckoutPayment } from "@/lib/checkoutConsent";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const result = await recordCheckoutConsent(await request.json(), { inIndia: visitorInIndia(request) });
    if (result.orderId) {
      // A course order by Wise, or by UPI to our own address, counts from here on, also when the buyer never comes back to press "I have paid".
      await updateCheckoutPayment(result.consentId, { provider: "wise", status: "awaiting_payment", reference: result.consentId });
      if (checkRateLimit(`transfer:${getClientIp(request)}`, 10, 3_600_000).allowed) after(() => sendTransferMails(result.consentId));
    }
    return NextResponse.json({ consentId: result.consentId, orderId:result.orderId, upiTo: result.upiTo || undefined, total: result.total });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to record terms acceptance." }, { status: 400 });
  }
}
