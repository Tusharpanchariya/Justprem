import { NextResponse } from "next/server";
import { giftBalance } from "@/lib/academy/gifts";
import { openedAnswer } from "@/lib/academy/openedAnswer";
import { fulfilPayment } from "@/lib/academy/orders";
import { requirePayableOrder } from "@/lib/checkoutConsent";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";

export const maxDuration = 60;

/** The loves a signed-in student can use on the payment step. */
export async function GET() {
  const { user } = await getAuthenticatedStudent().catch(() => ({ user: null }));
  const admin = createSupabaseAdminClient();
  if (!user || !admin) return NextResponse.json({ loves: 0 });
  return NextResponse.json(await giftBalance(admin, user.id), { headers: { "Cache-Control": "private, no-store" } });
}

/** An order that loves pay in full. Nothing goes to a payment company. */
export async function POST(request: Request) {
  try {
    const { consentId } = (await request.json()) as { consentId?: string };
    const order = await requirePayableOrder(consentId, "loves");
    if (order.total > 0 || !order.snapshot.loves) return NextResponse.json({ error: "There is still something to pay for this order." }, { status: 400 });
    const paid = await fulfilPayment({ consentId: order.consentId, provider: "loves", reference: order.consentId });
    return openedAnswer(request, paid, { paymentId: order.consentId });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Your loves could not be used just now." }, { status: 400 });
  }
}
