import { COURSES, COURSE_OFFER } from "@/lib/coursePricing";
import { mockHarmoniums } from "@/lib/data/mockProducts";

/**
 * Prices the owner sets in the panel, from the tables `products` and `courses`.
 * The prices in the code are only used when a row is missing or the database cannot be reached.
 */
export type CoursePrices = {
  mainPriceEUR: number;
  offerPriceEUR: number;
  /** The moment the offer ends. Empty: it runs until it is taken off. */
  endsAt: string | null;
};
export type LivePrices = {
  /** By the id a harmonium has in this shop. */
  harmoniums: Record<string, number>;
  courses: Record<string, CoursePrices>;
  /** The ids of the harmoniums on the shelf today. All others are made on demand. */
  inStock: string[];
  /** Only for a visitor in India: the price of Level 1 in rupees, see rupeesFor. */
  upiINR?: number | null;
};

export const CODE_PRICES: LivePrices = {
  harmoniums: Object.fromEntries(mockHarmoniums.map(({ id, priceEUR }) => [id, priceEUR])),
  courses: Object.fromEntries(
    Object.values(COURSES).map(({ id, mainPriceEUR, offerPriceEUR }) => [id, { mainPriceEUR, offerPriceEUR, endsAt: COURSE_OFFER.endsAt }]),
  ),
  inStock: mockHarmoniums.filter(({ availability }) => availability === "IN_STOCK").map(({ id }) => id),
};

/** Harmoniums that have another name in the table than in the address of their page. */
const PRODUCT_IDS: Record<string, string> = {
  terra: "prithvi",
  "prem-agni": "kali",
  "royal-amethyst": "lalita",
  ganga: "sage",
};

/** The name of a harmonium in the table `products`. */
export const productRowId = (slug: string) => PRODUCT_IDS[slug] ?? slug;

type ProductRow = { id: string; price_eur: number | string | null };
/** From the view `stock_on_hand`, which the Products page of the admin and every paid order change. */
type StockRow = { product_id: string; on_hand: number; counted: boolean };
type CourseRow = { id: string; price_eur: number | string | null; main_price_eur?: number | string | null; offer_until?: string | null };

const amount = (value: unknown) => {
  const price = value == null || value === "" ? NaN : Number(value);
  return Number.isFinite(price) && price > 0 ? price : null;
};

/** Shown on the home page, without a page of its own. */
const HOME_ONLY = { id: "6", slug: "kirtan-mini-deluxe" };

export function pricesFromRows(products: ProductRow[], courses: CourseRow[], stock: StockRow[]): LivePrices {
  const harmoniums = { ...CODE_PRICES.harmoniums };
  for (const { id, slug } of [...mockHarmoniums, HOME_ONLY]) {
    const price = amount(products.find((row) => row.id === productRowId(slug))?.price_eur);
    if (price) harmoniums[id] = price;
  }
  const result = { ...CODE_PRICES.courses };
  for (const row of courses) {
    const price = amount(row.price_eur);
    // Without the two offer columns the table cannot tell an offer from a normal price.
    if (!result[row.id] || !price || !("main_price_eur" in row)) continue;
    const main = amount(row.main_price_eur);
    result[row.id] =
      main && main > price
        ? { mainPriceEUR: main, offerPriceEUR: price, endsAt: row.offer_until ? `${row.offer_until}T23:59:00+01:00` : null }
        : { mainPriceEUR: price, offerPriceEUR: price, endsAt: null };
  }
  const inStock = mockHarmoniums
    .filter(({ slug }) => stock.some((row) => row.product_id === productRowId(slug) && row.counted && row.on_hand > 0))
    .map(({ id }) => id);
  return { harmoniums, courses: result, inStock };
}

/** What a course costs at this moment. */
export function getCoursePrice(courseId: string, prices: LivePrices = CODE_PRICES, now: number = Date.now()) {
  const { mainPriceEUR, offerPriceEUR, endsAt } = prices.courses[courseId];
  const offerActive = offerPriceEUR < mainPriceEUR && (!endsAt || now < Date.parse(endsAt));
  return {
    mainPriceEUR,
    offerPriceEUR,
    priceEUR: offerActive ? offerPriceEUR : mainPriceEUR,
    offerActive,
    /** "10 January", in the words of the shop. */
    endsLabel: endsAt ? new Date(endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Paris" }) : null,
  };
}
