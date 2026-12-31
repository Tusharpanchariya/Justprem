import { revalidateTag, unstable_cache } from "next/cache";
import { CODE_PRICES, pricesFromRows, type LivePrices } from "@/lib/livePrices";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const TAG = "live-prices";

// Fails when the database does not answer, so that the last good prices stay in use.
async function askDatabase(): Promise<LivePrices> {
  const admin = createSupabaseAdminClient();
  if (!admin) return CODE_PRICES;
  const [products, courses, stock] = await Promise.all([admin.from("products").select("id,price_eur"), admin.from("courses").select("*"), admin.from("stock_on_hand").select("product_id,on_hand,counted")]);
  if (products.error || courses.error || stock.error) throw new Error((products.error ?? courses.error ?? stock.error)?.message);
  return pricesFromRows(products.data, courses.data, stock.data);
}
const readPrices = unstable_cache(askDatabase, ["jp-live-prices-v2"], { revalidate: 60, tags: [TAG] });

/** For a page: the prices, and the moment they were used. The browser then asks /api/prices for the newest ones. */
export async function getPagePrices() {
  return { initial: await rememberedPrices(), builtAt: Date.now() };
}

/**
 * The prices of this very moment, for the browser, the cart and the checkout.
 * Only for route handlers: when a price has changed, the remembered prices of the pages are thrown away too.
 */
export async function getLivePrices(): Promise<LivePrices> {
  try {
    const [fresh, remembered] = await Promise.all([askDatabase(), rememberedPrices()]);
    if (JSON.stringify(fresh) !== JSON.stringify(remembered)) revalidateTag(TAG, { expire: 0 });
    return fresh;
  } catch (error) {
    console.error("The newest prices could not be read:", error);
    return rememberedPrices();
  }
}

async function rememberedPrices(): Promise<LivePrices> {
  try {
    return await readPrices();
  } catch (error) {
    console.error("The live prices could not be read:", error);
    return CODE_PRICES;
  }
}
