import { after } from "next/server";
import { visitorInIndia } from "@/lib/academy/courseCheckout";
import { getAcademySettings } from "@/lib/academySettings";
import { recheckPaymentsNowAndThen } from "@/lib/academy/recheckPayments";
import { getLivePrices } from "@/lib/livePricesServer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A page can be older than the last change in the panel, so the browser asks once more. */
export async function GET(request: Request) {
  after(recheckPaymentsNowAndThen);
  const [prices, { upiINR }] = await Promise.all([getLivePrices(), getAcademySettings()]);
  return Response.json({ ...prices, upiINR: visitorInIndia(request) ? upiINR : null }, { headers: { "Cache-Control": "no-store" } });
}
