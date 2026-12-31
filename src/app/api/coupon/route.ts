import { NextResponse } from "next/server";
import { z } from "zod";
import { linesToPay } from "@/lib/bundles";
import { priceLines } from "@/lib/checkoutConsent";
import { getLivePrices } from "@/lib/livePricesServer";
import { codeDiscount } from "@/lib/orderDiscount";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const schema = z.object({
  code: z.string().trim().min(1).max(100),
  email: z.string().trim().max(254).default(""),
  items: z.array(z.object({ id: z.string().max(100), quantity: z.number().int().min(1).max(10) })).min(1).max(30),
});

/** Shows what a code takes off. The payment step counts it again on the server. */
export async function POST(request: Request) {
  const limit = checkRateLimit(`coupon:${getClientIp(request)}`, 12, 15 * 60_000);
  if (!limit.allowed) return NextResponse.json({ error: `Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minutes and try again.` }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please type your code." }, { status: 400 });
  try {
    const applied = await codeDiscount(createSupabaseAdminClient(), parsed.data.code, linesToPay(await priceLines(parsed.data.items, await getLivePrices()), true), parsed.data.email);
    return "error" in applied ? NextResponse.json(applied, { status: 400 }) : NextResponse.json({ coupon: applied });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to validate this coupon code." }, { status: 400 });
  }
}
