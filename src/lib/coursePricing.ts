/**
 * The one place for course names, prices and the launch offer.
 * Every page, the cart and the checkout read from here, on the server as well as in the browser.
 */
export const LEVEL_1_ID = "recorded-bhakti-foundation";
/** The Level 1 page with the payment step open. */
export const ENROLL_URL = "/sound-of-devotion/recorded-foundation?enroll=1";
export const LEVEL_2_ID = "2-months-bhakti-foundation";
/** The digital book, sold on its own. Its owners open only the book, no lessons. */
export const BOOK_ID = "level-1-book";
/** Sold out: it is not in COURSES below, so the checkout refuses it. */
export const SIX_MONTH_ID = "6-months-deep-immersion";

/** 10 January 2027, 23:59, Central European Time. After this moment the main prices apply by themselves. */
export const COURSE_OFFER = {
  endsAt: "2027-01-10T23:59:00+01:00",
  endsLabel: "10 January",
};

/**
 * Adds 6% to courses paid with PayPal, shown as its own line before paying.
 * Leave it off until Abhishek confirms: PayPal's user agreement for India does not allow a surcharge.
 */
export const PAYPAL_COURSE_FEE_ENABLED: boolean = false;
export const PAYPAL_COURSE_FEE_PERCENT = 6;

/** A private lesson on Zoom. Level 1 students can add one; Level 2 has some included. */
export const LIVE_LESSON = { priceEUR: 50, priceINR: 5000, minutes: 90, includedInLevel2: 4 };

export type CourseProduct = {
  id: string;
  level: string;
  name: string;
  /** Shown in the cart, at checkout, and on the invoice and order email. */
  orderName: string;
  slug: string;
  route: string;
  mainPriceEUR: number;
  offerPriceEUR: number;
};

export const COURSES: Record<string, CourseProduct> = {
  [LEVEL_1_ID]: {
    id: LEVEL_1_ID,
    level: "Level 1",
    name: "Awakening",
    orderName: "Awakening – Sound of Devotion, Level 1",
    slug: "sound-of-devotion-foundation",
    route: "/sound-of-devotion/recorded-foundation",
    mainPriceEUR: 108,
    offerPriceEUR: 54,
  },
  [LEVEL_2_ID]: {
    id: LEVEL_2_ID,
    level: "Level 2",
    name: "Bhāva",
    orderName: "Bhāva – Sound of Devotion, Level 2",
    slug: "sound-of-devotion-level-2",
    route: "/sound-of-devotion/level-2",
    mainPriceEUR: 850,
    offerPriceEUR: 425,
  },
  [BOOK_ID]: {
    id: BOOK_ID,
    level: "Digital book",
    name: "Just Play Sing Prem · Level One",
    orderName: "Just Play Sing Prem – Level One, digital book",
    slug: "just-play-sing-prem-level-one",
    route: "/sound-of-devotion/recorded-foundation#book",
    mainPriceEUR: 10,
    offerPriceEUR: 10,
  },
};

export const isCourseProduct = (id: string) => Object.hasOwn(COURSES, id);

export const isCourseOfferActive = (now: number = Date.now()) => now < Date.parse(COURSE_OFFER.endsAt);

export function getCoursePrice(courseId: string, offerActive: boolean = isCourseOfferActive()) {
  const { mainPriceEUR, offerPriceEUR } = COURSES[courseId];
  return { mainPriceEUR, priceEUR: offerActive ? offerPriceEUR : mainPriceEUR, offerActive: offerActive && offerPriceEUR < mainPriceEUR };
}

export const formatEUR = (amount: number) =>
  `€${amount.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;
