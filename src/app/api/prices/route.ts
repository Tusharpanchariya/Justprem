import { getLivePrices } from "@/lib/livePricesServer";

export const dynamic = "force-dynamic";

/** A page can be older than the last change in the panel, so the browser asks once more. */
export async function GET() {
  return Response.json(await getLivePrices(), { headers: { "Cache-Control": "no-store" } });
}
