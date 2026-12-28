import { unstable_cache } from "next/cache";
import { CODE_PRICES, pricesFromRows, type LivePrices } from "@/lib/livePrices";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

// Fails when the database does not answer, so that the last good prices stay in use.
const readPrices = unstable_cache(
  async (): Promise<LivePrices> => {
    const admin = createSupabaseAdminClient();
    if (!admin) return CODE_PRICES;
    const [products, courses] = await Promise.all([admin.from("products").select("id,price_eur"), admin.from("courses").select("*")]);
    if (products.error || courses.error) throw new Error(products.error?.message ?? courses.error?.message);
    return pricesFromRows(products.data, courses.data);
  },
  ["jp-live-prices-v1"],
  { revalidate: 60, tags: ["live-prices"] },
);

/** For a page: the prices, and the moment they were used. */
export async function getPagePrices() {
  return { initial: await getLivePrices(), builtAt: Date.now() };
}

/** The same prices for the pages, the cart and the checkout, at most about a minute old. */
export async function getLivePrices(): Promise<LivePrices> {
  try {
    return await readPrices();
  } catch (error) {
    console.error("The live prices could not be read:", error);
    return CODE_PRICES;
  }
}
