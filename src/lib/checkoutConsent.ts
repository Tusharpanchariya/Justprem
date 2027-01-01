import { level1Gift, linesToPay, withCouponPrice, type Level1Gift } from "@/lib/bundles";
import { AURA_MINI_FINISHES } from "@/lib/data/auraFinishes";
import { cleanSource, type VisitSource } from "@/lib/visitSource";
import { getAcademySettings } from "@/lib/academySettings";
import { CARD_PAYMENTS_ENABLED, courseQuote, hasRupeePrice, DIGITAL_POLICY_VERSION, digitalTerms, PREVIOUS_DIGITAL_POLICY_VERSION } from "@/lib/academy/courseCheckout";
import { createClient } from "@supabase/supabase-js";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { isCourseComingSoon } from "@/lib/courseAvailability";
import { lookupAuthUserStatusByEmail } from "@/lib/auth/accountGuards";
import { voicesOpenForVisitor } from "@/lib/i18n/access";
import { isVoice } from "@/lib/i18n/voices";
import { BOOK_ID, COURSES, isCourseProduct, isLevel2, LEVEL_1_ID } from "@/lib/coursePricing";
import { getCoursePrice, type LivePrices } from "@/lib/livePrices";
import { getLivePrices } from "@/lib/livePricesServer";
import { hasInstallments, INSTALLMENT_CHOICES, installmentName, installmentsOf, installmentTerms, rupeeInstallmentsOf, type InstallmentMark } from "@/lib/installments";
import { codeDiscount, giftDiscount, refuseUsedCoupon } from "@/lib/orderDiscount";
import { COLLABORATION_REFERRAL, calculateOrderPricing, getPayPalFee, type OrderDiscount } from "@/lib/pricing";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";
import { buildPurchasePolicySnapshot, HARMONIUM_POLICY_VERSION, PREVIOUS_HARMONIUM_POLICY_VERSIONS } from "@/lib/harmoniumPurchasePolicies";

export type OrderLine = {
  id: string;
  name: string;
  quantity: number;
  priceEUR: number;
  /** The crossed-out price, when a course is bought at the offer price. */
  mainPriceEUR?: number;
  /** Only for a harmonium: whether it was made on demand or in stock when it was ordered. */
  onDemand?: boolean;
};

/** What the server worked out and saved when the customer accepted the terms. */
export type OrderSnapshot = {
  method?: string;
  currency?: string;
  items: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponCode: string | null;
  /** Set when the code opens one course, and not a coupon of the shop. */
  codeCourseId?: string | null;
  loves?: number;
  /** Set when the buyer sends the money by UPI to this address. The team confirms it by hand, like a Wise transfer. */
  upiTo?: string;
  paypalFee?: number;
  studentId?: string | null;
  /** Where the buyer came from, such as Instagram, from the tags of the link. */
  utm?: VisitSource;
  /** Set when this order pays one part of a course. */
  installment?: InstallmentMark;
  collaboration?: true;
  /** Why Level 1 comes as a gift. Missing on older orders: there every harmonium brought it. */
  level1Gift?: Level1Gift;
  /** Set when this order pays one private lesson. */
  lessonId?: string;
};

export type CheckoutConsentInput = {
  accepted?: boolean;
  policyVersion?: string;
  countryCode?: string;
  country?: string;
  email?: string;
  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  items?: Array<{ id: string; quantity: number; name?: string }>;
  couponCode?: string;
  /** How many loves the student wants to use. */
  loves?: number;
  referralCode?: string;
  paymentMethod?: string;
  /** The total on the customer's screen. A different price is never charged without showing it first. */
  shownTotal?: number;
  shownCurrency?: string;
  utm?: unknown;
  /** The number of parts on the screen, when the course is paid in installments. */
  installments?: number;
};

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("Checkout storage is missing NEXT_PUBLIC_SUPABASE_URL. Add your Supabase project URL to the server environment and restart the app.");
  if (!key) throw new Error("Checkout storage is missing SUPABASE_SECRET_KEY. Add a server-only Supabase secret key (or SUPABASE_SERVICE_ROLE_KEY) to .env.local and restart the app. Never use the publishable key for checkout storage.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The names and prices of a cart, never from the browser. */
export async function priceLines(items: Array<{ id: string; quantity: number; name?: string }>, prices: LivePrices): Promise<OrderLine[]> {
  const voices = items.some(({ id }) => isVoice(id)) && (await voicesOpenForVisitor());
  return items.map(({ id, quantity, name }) => {
    if (isCourseProduct(id)) {
      if (isCourseComingSoon(id) || quantity !== 1 || (isVoice(id) && !voices)) {
        throw new Error("This course is not available for that quantity right now.");
      }
      const { priceEUR, mainPriceEUR, offerActive } = getCoursePrice(id, prices);
      return { id, name: COURSES[id].orderName, quantity: 1, priceEUR, ...(offerActive ? { mainPriceEUR } : {}) };
    }
    const product = mockHarmoniums.find((entry) => entry.id === id);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10 || product.availability === "SOLD_OUT") throw new Error("Your cart contains an invalid or unavailable product.");
    // The colour chosen for an Aura Mini belongs on the order. Nothing else of the name comes from the browser.
    const finish = product.slug === "aura-mini" ? AURA_MINI_FINISHES.find((colour) => [colour.name, colour.hex].some((word) => String(name ?? "").endsWith(` · ${word} finish`)))?.name : undefined;
    return { id: product.id, name: product.name + (finish ? ` · ${finish} finish` : ""), quantity, priceEUR: prices.harmoniums[product.id] ?? product.priceEUR, onDemand: !prices.inStock.includes(product.id) };
  });
}

/** Nobody pays twice for a course that is open already. */
async function refuseOwnedCourses(courseIds: string[], userId: string) {
  const { data } = await database().from("course_enrollments").select("course_id").eq("user_id", userId).eq("status", "active");
  const owned = (data ?? []).map((row) => row.course_id as string);
  if (courseIds.some(isLevel2) && owned.some(isLevel2)) {
    throw new Error("This email already has Level 2. Sign in and you find it in My Courses. Would you like to add live lessons? Write to connect@justprem.in.");
  }
  if (courseIds.some((id) => owned.includes(id) || (id === BOOK_ID && owned.includes(LEVEL_1_ID)))) {
    throw new Error("This email already has this course. Sign in, or use “Forgot password?” on the sign-in page, and you find it in My Courses.");
  }
}

/** A spoken language belongs to the course: without the course it would open nothing. */
async function refuseVoiceAlone(lines: OrderLine[], gift: Level1Gift, userId: string | undefined) {
  // Level 1 is in this order, or it comes as a gift.
  if (!lines.some(({ id }) => isVoice(id)) || gift || lines.some(({ id }) => id === LEVEL_1_ID)) return;
  if (userId) {
    const { data } = await database().from("course_enrollments").select("id").eq("user_id", userId).eq("course_id", LEVEL_1_ID).eq("status", "active").limit(1);
    if (data?.length) return;
  }
  throw new Error("The spoken languages are an addition to Level 1. Add the course to your order, or use the email of your course.");
}

export async function recordCheckoutConsent(input: CheckoutConsentInput, { inIndia = false } = {}) {
  if (input.accepted !== true) throw new Error("Please review and accept the applicable terms and conditions before proceeding.");

  const countryCode = input.countryCode?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new Error("Select a valid country before continuing.");
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || !input.name || !Array.isArray(input.items) || !input.items.length) throw new Error("Complete your contact and cart details before continuing.");

  const prices = await getLivePrices();
  const cart = await priceLines(input.items, prices);
  // A code or loves take the place of the gift that comes with a harmonium.
  const reduced = Boolean(input.couponCode) || Number(input.loves) > 0;
  const gift = level1Gift(cart, reduced);
  const lines = linesToPay(cart, reduced);
  const courseIds = lines.map((line) => line.id).filter(isCourseProduct);
  if (courseIds.filter(isLevel2).length > 1) throw new Error("Please choose one of the two options of Level 2, with or without live lessons.");
  const digital = courseIds.length===lines.length;
  const foundation = digital && lines.length===1 && courseIds[0]===LEVEL_1_ID;
  const version=digital?DIGITAL_POLICY_VERSION:HARMONIUM_POLICY_VERSION;
  if(input.policyVersion!==version)throw new Error("Please review the current terms and try again.");
  const method=input.paymentMethod;
  const byUpi=method==="upi";
  // The price in rupees is for people in India. The country on the form alone is not enough.
  if(byUpi&&(!digital||lines.length!==1||!hasRupeePrice(courseIds[0])||countryCode!=="IN"||!inIndia))throw new Error("The price in rupees is for Level 1 and Level 2, paid by UPI from India. Please choose another way to pay.");
  if(foundation&&!["razorpay","upi","paypal","wise","loves"].includes(method??""))throw new Error("Select a payment method.");
  if(method==="razorpay"&&!CARD_PAYMENTS_ENABLED)throw new Error("Card payment is not available at the moment. Please choose Wise or PayPal.");
  // Paying needs no account. A signed-in student buys courses for their own email, whatever was typed.
  const wantsLoves = Number(input.loves) > 0;
  const signedIn = (await getAuthenticatedStudent().catch(() => null))?.user ?? null;
  const typedEmail = input.email.trim().toLowerCase();
  const student = signedIn?.email && (courseIds.length || wantsLoves || signedIn.email.toLowerCase() === typedEmail) ? signedIn : null;
  const email = student?.email?.toLowerCase() ?? typedEmail;
  if (new Set(courseIds).size !== courseIds.length) throw new Error("A course is in your cart twice. Please take one out before paying.");
  if (courseIds.length) {
    const owner = student?.id ?? (await lookupAuthUserStatusByEmail(email))?.userId;
    if (owner) await refuseOwnedCourses(courseIds, owner);
    await refuseVoiceAlone(lines, gift, owner);
  }

  let installment: InstallmentMark | undefined;
  if (input.installments) {
    if (lines.length !== 1 || !hasInstallments(courseIds[0])) throw new Error("Only Level 2 can be paid in installments.");
    if (input.couponCode || wantsLoves) throw new Error("A code or loves can only be used when you pay at once.");
    // Whether the price is still the one on the screen is checked below, with the first part.
    if (!INSTALLMENT_CHOICES.includes(input.installments)) throw new Error("Please choose 2 or 3 monthly installments.");
    const { priceEUR, offerActive } = getCoursePrice(courseIds[0], prices);
    const inEuros = installmentsOf(priceEUR, input.installments);
    const amounts = byUpi ? rupeeInstallmentsOf((await getAcademySettings()).upiINR, courseIds[0], offerActive, input.installments) : inEuros;
    installment = { part: 1, of: amounts.length, amounts, ...(byUpi ? { currency: "INR" as const } : {}), startedAt: new Date().toISOString() };
    lines[0] = { id: lines[0].id, name: installmentName(lines[0].name, 1, amounts.length), quantity: 1, priceEUR: inEuros[0] };
  }

  const admin = createSupabaseAdminClient();
  let applied: OrderDiscount | null = null;
  if (wantsLoves) {
    if (input.couponCode) throw new Error("Loves and a discount code cannot be used together.");
    if (!student || !admin) throw new Error("Please sign in to use your loves.");
    const fromLoves = await giftDiscount(admin, student.id, Number(input.loves), lines);
    if ("error" in fromLoves) throw new Error(fromLoves.error);
    applied = fromLoves;
  } else if (input.couponCode) {
    const code = await codeDiscount(admin, input.couponCode, lines, email);
    if ("error" in code) throw new Error(code.error);
    applied = code;
  }
  const charged = withCouponPrice(lines, applied?.kind);
  const original = calculateOrderPricing(charged, applied, method);
  const quote=byUpi&&installment?{subtotal:installment.amounts[0],discount:0,total:installment.amounts[0],currency:"INR"}:foundation||byUpi?courseQuote(await getAcademySettings(),method!,original.subtotal,original.discount,getCoursePrice(courseIds[0],prices).offerActive,courseIds[0]):null;
  const pricing=quote?{...original,...quote}:original;
  const currency=quote?.currency??"EUR";
  if((foundation||byUpi)&&(!Number.isFinite(input.shownTotal)||input.shownCurrency!==currency))throw new Error("Please reload the checkout and check the currency.");
  if (typeof input.shownTotal === "number" && Math.abs(input.shownTotal - pricing.total) > 0.01) {
    throw new Error("The price has changed since you opened this page. Please reload it and check the new total before paying.");
  }
  const upiTo = byUpi ? (await getAcademySettings()).upiId : "";
  const utm = cleanSource(input.utm);
  const referralCode = applied?.collaboration ? COLLABORATION_REFERRAL : typeof input.referralCode === "string" ? input.referralCode.trim().slice(0, 100) || null : null;
  const { data, error } = await database().rpc("create_checkout_consent", {
    p_email: email, p_country_code: countryCode,
    p_currency: currency, p_order_total: pricing.total,
    p_order_snapshot: { method, ...(quote ? {currency} : {}), ...(upiTo ? { upiTo } : {}), items: charged, subtotal: pricing.subtotal, deliveryFee: pricing.deliveryFee, discount: pricing.discount, paypalFee: pricing.paypalFee, couponCode: applied?.code ?? null, codeCourseId: applied?.courseId ?? null, loves: applied?.loves ?? 0, referralCode, studentId: student?.id ?? null, ...(utm ? { utm } : {}), ...(installment ? { installment } : {}), ...(applied?.collaboration ? { collaboration: true } : {}), level1Gift: gift },
    p_customer_snapshot: { name: input.name, phone: input.phone ?? "", address: input.address ?? "", city: input.city ?? "", region: input.region ?? "", country: input.country ?? "", postalCode: input.postalCode ?? "" },
    p_policy_version: version, p_policy_snapshot: digital ? {version, terms:installment ? `${digitalTerms(courseIds)} ${installmentTerms(installment.amounts, installment.startedAt, installment.currency)}` : digitalTerms(courseIds)} : { ...buildPurchasePolicySnapshot(countryCode), ...(courseIds.length ? { terms: digitalTerms(courseIds) } : {}) },
  });
  if (error) {
    console.error("Supabase create_checkout_consent RPC error:", error);
    const code = (error as { code?: string }).code;
    if (code === "42883" || code === "PGRST202" || code === "42P01" || code === "PGRST205") {
      throw new Error("Checkout database tables are not set up yet. Please run supabase_checkout_terms.sql in Supabase SQL Editor.");
    }
    throw new Error("We could not securely save your terms acceptance. Please check your Supabase configuration and try again.");
  }
  const receipt=(foundation&&method==="wise")||upiTo?await database().from("checkout_policy_acceptances").select("order_id").eq("id",data).single():null;
  if(receipt?.error)throw Error("Unable to prepare the order number.");
  return { consentId: data as string, orderId:receipt?.data?.order_id, upiTo, ...pricing };
}

export async function requireCheckoutConsent(consentId: unknown, requireCurrentPolicy = true) {
  if (typeof consentId !== "string" || !/^[0-9a-f-]{36}$/i.test(consentId)) throw new Error("Please accept the purchase terms before starting payment.");
  const { data, error } = await database().from("checkout_policy_acceptances")
    .select("id,order_id,accepted,accepted_at,policy_version,policy_snapshot,country_code,order_total,currency,checkout_orders!inner(id,customer_email,order_snapshot,customer_snapshot,payment_status,payment_provider,payment_reference)")
    .eq("id", consentId).eq("accepted", true).maybeSingle();
  if (error || !data || (requireCurrentPolicy && ![HARMONIUM_POLICY_VERSION,...PREVIOUS_HARMONIUM_POLICY_VERSIONS,DIGITAL_POLICY_VERSION,PREVIOUS_DIGITAL_POLICY_VERSION].includes(data.policy_version))) throw new Error("A valid current terms acceptance is required before payment.");
  return data;
}

/** Keeps the loves of an order aside while it is being paid, so they cannot be used twice. */
async function holdLoves(orderId: string, { loves, studentId }: OrderSnapshot) {
  if (!loves) return;
  const { data } = await database().rpc("reserve_loves", { p_user_id: studentId, p_order_id: orderId, p_loves: loves });
  if (data !== true) throw new Error("You have fewer loves now than before. Please choose again.");
}

/** The saved order to charge: the amount never comes from the browser. */
export async function requirePayableOrder(consentId: unknown, provider: "razorpay" | "paypal" | "loves" | "wise") {
  const consent = (await requireCheckoutConsent(consentId)) as unknown as {
    id: string;
    accepted_at: string;
    order_total: number;
    checkout_orders: { id: string; customer_email: string; payment_status: string; order_snapshot: OrderSnapshot };
  };
  const { id: orderId, customer_email: email, payment_status: status, order_snapshot: snapshot } = consent.checkout_orders;
  if (!snapshot?.items?.length) throw new Error("Your cart is empty.");
  if(snapshot.method && (snapshot.method==="upi"?(snapshot.upiTo?"wise":"razorpay"):snapshot.method)!==provider)throw new Error("Please accept the terms for this payment method.");
  if (status !== "pending" && status !== "awaiting_payment") throw new Error("This order has already been paid.");
  // The same course or language, paid from another tab after the terms of this order were accepted.
  const courseIds = snapshot.items.map(({ id }) => id).filter(isCourseProduct);
  if (courseIds.length && !snapshot.installment) {
    const owner = snapshot.studentId ?? (await lookupAuthUserStatusByEmail(email))?.userId;
    if (owner) await refuseOwnedCourses(courseIds, owner);
  }
  // The same part, paid from another tab or with another way of paying in the meantime.
  if (snapshot.installment?.firstOrderId) {
    const { count } = await database().from("checkout_orders").select("id", { head: true, count: "exact" }).eq("payment_status", "paid")
      .eq("order_snapshot->installment->>firstOrderId", snapshot.installment.firstOrderId).eq("order_snapshot->installment->>part", String(snapshot.installment.part));
    if (count) throw new Error("This installment is paid already. Please reload the page.");
  }
  if (snapshot.lessonId) {
    const { data: lesson } = await database().from("live_lessons").select("status,pay_until").eq("id", snapshot.lessonId).maybeSingle();
    if (lesson?.status !== "accepted" || Date.parse(lesson.pay_until) < Date.now()) throw new Error("This lesson does not wait for a payment any more. Please reload the page.");
  }
  // The fee belongs to the way of paying that was on the screen when the terms were accepted.
  if (getPayPalFee(snapshot.items, { discount: snapshot.discount, courseId: snapshot.codeCourseId ?? undefined }, provider) !== (snapshot.paypalFee ?? 0)) {
    throw new Error("The payment method changed. Please review the total and accept the terms again.");
  }
  // An accepted offer price stays valid for a day, not for good.
  if (Date.now() - Date.parse(consent.accepted_at) > 86_400_000) {
    throw new Error("Too much time has passed since you accepted the terms. Please review the total and accept them again.");
  }
  const total = Number(consent.order_total);
  if (provider !== "loves" && !(total > 0)) throw new Error("This order has nothing to pay online. Please contact JustPrem.");
  if (snapshot.couponCode) await refuseUsedCoupon(database(), snapshot.couponCode, orderId);
  await holdLoves(orderId, snapshot);
  return { consentId: consent.id, orderId, total, snapshot };
}

/** Notes where a payment stands. A paid or refunded order never goes back to waiting. */
export async function updateCheckoutPayment(consentId: unknown, values: { provider: string; status: string; reference?: string }) {
  const consent = (await requireCheckoutConsent(consentId, false)) as unknown as { order_id: string };
  const change = database()
    .from("checkout_orders")
    .update({ payment_provider: values.provider, payment_status: values.status, payment_reference: values.reference ?? null })
    .eq("id", consent.order_id)
    .neq("payment_status", "refunded");
  const { error } = await (values.status === "paid" ? change : change.neq("payment_status", "paid"));
  if (error) throw new Error("Could not update the payment record.");
  return consent.order_id;
}
