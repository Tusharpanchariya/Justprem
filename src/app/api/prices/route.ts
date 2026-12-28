import { after } from "next/server";
import { recheckPaymentsNowAndThen } from "@/lib/academy/recheckPayments";
import { getLivePrices } from "@/lib/livePricesServer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A page can be older than the last change in the panel, so the browser asks once more. */
export async function GET() {
  after(recheckPaymentsNowAndThen);
  return Response.json(await getLivePrices(), { headers: { "Cache-Control": "no-store" } });
}
