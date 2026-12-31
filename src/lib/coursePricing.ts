import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { VOICE_LANGUAGES, VOICE_NAMES, VOICE_PRICE_EUR, voiceId } from "@/lib/i18n/voices";

/**
 * The one place for course names.
 * The prices and the offer here are only the fallback: the owner sets them in the panel, see livePrices.ts.
 */
export const LEVEL_1_ID = "recorded-bhakti-foundation";
/** The Level 1 page with the payment step open. */
export const ENROLL_URL = "/sound-of-devotion/recorded-foundation?enroll=1";
export const LEVEL_2_ID = "2-months-bhakti-foundation";
/** Level 2 without the live lessons: the same recorded course and PDFs. It is a product of its own, with its own price in the panel. */
export const LEVEL_2_RECORDED_ID = "level-2-recorded";
/** The digital book, sold on its own. Its owners open only the book, no lessons. */
export const BOOK_ID = "level-1-book";
/** Sold out: it is not in COURSES below, so the checkout refuses it. */
export const SIX_MONTH_ID = "6-months-deep-immersion";

/** 10 January 2027, 23:59, Central European Time. After this moment the main prices apply by themselves. */
export const COURSE_OFFER = {
  endsAt: "2027-01-10T23:59:00+01:00",
};

/** The day Level 2 goes live, in the time of Nepal. Everybody can register before. */
const LEVEL_2_OPENS_AT = "2027-01-05T00:00:00+05:45";
/** The same words on the pages, at checkout and in the emails. Change them together with the date. */
export const LEVEL_2_OPENS_TEXT = "The course goes live on 5 January.";
/** The option with private lessons does not wait for the recordings. */
export const LEVEL_2_LESSONS_FIRST_TEXT = "You can book your live sessions right away. The recorded lessons go live on 5 January.";
export const level2OpensText = (courseIds: string[]) => (LIVE_LESSONS_ENABLED && courseIds.includes(LEVEL_2_ID) ? LEVEL_2_LESSONS_FIRST_TEXT : LEVEL_2_OPENS_TEXT);
export const level2IsLive = (now: number) => now >= Date.parse(LEVEL_2_OPENS_AT);

/**
 * Adds 6.5% to courses paid with PayPal, shown as its own line before paying.
 * Abhishek decided on 29 December 2026 to leave it off: PayPal's user agreement for India does not allow a surcharge.
 */
export const PAYPAL_COURSE_FEE_ENABLED: boolean = false;
export const PAYPAL_COURSE_FEE_PERCENT = 6.5;

/** A private lesson on Zoom. Level 1 students can add one; Level 2 has some included. */
export const LIVE_LESSON = { priceEUR: 50, priceINR: 5000, minutes: 90, includedInLevel2: 4 };

/** The id of a private lesson on an order. It is not a course: it opens nothing, it books one time. */
export const LIVE_LESSON_ID = "live-lesson";

/** Several lessons at once. The price is the same for each lesson until the owner decides on a better one. */
export const LESSON_PACKS = [
  { id: "live-lessons-5", lessons: 5, priceEUR: 250, priceINR: 25000 },
  { id: "live-lessons-10", lessons: 10, priceEUR: 500, priceINR: 50000 },
] as const;
export const lessonPack = (id: string) => LESSON_PACKS.find((pack) => pack.id === id);
/** Until this many hours before a lesson, a student can move or cancel it on the page. */
export const CHANGE_HOURS = 24;
/** How long a recording can be watched. */
export const RECORDING_DAYS = 90;

/** What a student agrees to before paying a package. */
export const PACK_TERMS = `I have read and accept the Course Terms & Refund Policy. I can move or cancel a lesson until ${CHANGE_HOURS} hours before it starts, and it is not lost. If I live in the EU or the UK, I can withdraw within 14 days, but I pay for the lessons that have already taken place.`;

/** What a student agrees to before paying one lesson. Shown on the page and saved with the order. */
export const LESSON_TERMS = "I have read and accept the Course Terms & Refund Policy. If I need another time, I tell my teacher as early as I can. If I live in the EU or the UK, I can withdraw within 14 days, but not after the lesson has taken place.";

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
    mainPriceEUR: 650,
    offerPriceEUR: 450,
  },
  [LEVEL_2_RECORDED_ID]: {
    id: LEVEL_2_RECORDED_ID,
    level: "Level 2, recorded course",
    name: "Bhāva",
    orderName: "Bhāva – Sound of Devotion, Level 2, without live lessons",
    slug: "sound-of-devotion-level-2-recorded",
    route: "/sound-of-devotion/level-2",
    // No later price is decided yet, so there is no offer here. The price stays until it is changed in the panel.
    mainPriceEUR: 300,
    offerPriceEUR: 300,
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
  // The Level 1 lessons spoken in another language. Each one is bought once, by someone who has the course.
  ...Object.fromEntries(
    VOICE_LANGUAGES.map((language) => [
      voiceId(language),
      {
        id: voiceId(language),
        level: "Spoken language",
        name: `Level 1 in ${VOICE_NAMES[language]}`,
        orderName: `Awakening, Level 1 – lessons spoken in ${VOICE_NAMES[language]}`,
        slug: voiceId(language),
        route: "/sound-of-devotion/recorded-foundation",
        mainPriceEUR: VOICE_PRICE_EUR,
        offerPriceEUR: VOICE_PRICE_EUR,
      },
    ]),
  ),
};

/** Both ways to buy Level 2 open the same recorded course. */
export const isLevel2 = (id: string) => id === LEVEL_2_ID || id === LEVEL_2_RECORDED_ID;
/** Does someone with these courses have this one? */
export const opensCourse = (ownedIds: string[], courseId: string) => ownedIds.includes(courseId) || (courseId === LEVEL_2_ID && ownedIds.some(isLevel2));
/** The private lessons belong only to the option that includes them. */
export const hasIncludedLessons = (ownedIds: string[]) => ownedIds.includes(LEVEL_2_ID);

export const isCourseProduct = (id: string) => Object.hasOwn(COURSES, id);

/** Everything that is taught and not shipped. All the rest of the shop is harmoniums. */
export const isTaught = (id: string) => isCourseProduct(id) || id === LIVE_LESSON_ID || Boolean(lessonPack(id));

export const formatEUR = (amount: number) =>
  `€${amount.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;
