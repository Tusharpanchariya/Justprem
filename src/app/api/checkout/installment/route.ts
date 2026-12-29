import { NextResponse } from "next/server";
import { z } from "zod";
import { startInstallment } from "@/lib/academy/installmentPlan";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const schema = z.object({ orderId: z.uuid(), part: z.number().int().min(2).max(12), paymentMethod: z.enum(["razorpay", "paypal", "wise", "upi"]) });

/** Prepares a later installment. The answer goes to the same payment steps as every other order. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "This payment link is not complete. Please open it from your email again." }, { status: 400 });
  if (!checkRateLimit(`installment:${getClientIp(request)}`, 20, 3_600_000).allowed) return NextResponse.json({ error: "Please try again later." }, { status: 429 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Payments are not connected at the moment. Please try again later." }, { status: 503 });
  try {
    const { orderId, part, paymentMethod } = parsed.data;
    return NextResponse.json(await startInstallment(admin, orderId, part, paymentMethod));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The payment could not be prepared." }, { status: 400 });
  }
}
