import { createClient } from "@supabase/supabase-js";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { isCourseComingSoon } from "@/lib/courseAvailability";
import { COURSES, getCoursePrice, isCourseProduct } from "@/lib/coursePricing";
import { calculateOrderPricing, getPayPalFee } from "@/lib/pricing";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { buildPurchasePolicySnapshot, HARMONIUM_POLICY_VERSION } from "@/lib/harmoniumPurchasePolicies";

export type OrderLine = {
  id: string;
  name: string;
  quantity: number;
  priceEUR: number;
  /** The crossed-out price, when a course is bought at the offer price. */
  mainPriceEUR?: number;
};

/** What the server worked out and saved when the customer accepted the terms. */
export type OrderSnapshot = {
  items: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponCode: string | null;
  paypalFee?: number;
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
  items?: Array<{ id: string; quantity: number }>;
  couponCode?: string;
  referralCode?: string;
  paymentMethod?: string;
  /** The total on the customer's screen. A different price is never charged without showing it first. */
  shownTotal?: number;
};

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("Checkout storage is missing NEXT_PUBLIC_SUPABASE_URL. Add your Supabase project URL to the server environment and restart the app.");
  if (!key) throw new Error("Checkout storage is missing SUPABASE_SECRET_KEY. Add a server-only Supabase secret key (or SUPABASE_SERVICE_ROLE_KEY) to .env.local and restart the app. Never use the publishable key for checkout storage.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function recordCheckoutConsent(input: CheckoutConsentInput) {
  if (input.accepted !== true) throw new Error("Please review and accept the applicable terms and conditions before proceeding.");
  if (input.policyVersion !== HARMONIUM_POLICY_VERSION) throw new Error("The purchase terms changed. Please review and accept the current terms.");
  const countryCode = input.countryCode?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new Error("Select a valid shipping country before continuing.");
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || !input.name || !Array.isArray(input.items) || !input.items.length) throw new Error("Complete your contact, shipping and cart details before continuing.");

  const lines: OrderLine[] = input.items.map(({ id, quantity }) => {
    if (isCourseProduct(id)) {
      if (isCourseComingSoon(id) || quantity !== 1) {
        throw new Error("This course is not available for that quantity right now.");
      }
      const { priceEUR, mainPriceEUR, offerActive } = getCoursePrice(id);
      return { id, name: COURSES[id].orderName, quantity: 1, priceEUR, ...(offerActive ? { mainPriceEUR } : {}) };
    }
    const product = mockHarmoniums.find((entry) => entry.id === id);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10 || product.availability === "SOLD_OUT") throw new Error("Your cart contains an invalid or unavailable product.");
    return { id: product.id, name: product.name, quantity, priceEUR: product.priceEUR };
  });
  // A course opens for the signed-in student, whatever email was typed into the form.
  const hasCourse = lines.some((line) => isCourseProduct(line.id));
  const student = hasCourse ? (await getAuthenticatedStudent()).user : null;
  if (!student?.email && hasCourse) {
    throw new Error("Please sign in to your student account before buying the course.");
  }
  const pricing = calculateOrderPricing(lines, input.couponCode, input.paymentMethod);
  if (input.couponCode && !pricing.coupon) throw new Error("That coupon code is not valid.");
  if (typeof input.shownTotal === "number" && Math.abs(input.shownTotal - pricing.total) > 0.01) {
    throw new Error("The price has changed since you opened this page. Please reload it and check the new total before paying.");
  }
  const referralCode = typeof input.referralCode === "string" ? input.referralCode.trim().slice(0, 100) || null : null;
  const { data, error } = await database().rpc("create_checkout_consent", {
    p_email: (student?.email ?? input.email).trim().toLowerCase(), p_country_code: countryCode,
    p_currency: "EUR", p_order_total: pricing.total,
    p_order_snapshot: { items: lines, subtotal: pricing.subtotal, deliveryFee: pricing.deliveryFee, discount: pricing.coupon?.discount ?? 0, paypalFee: pricing.paypalFee, couponCode: pricing.coupon?.code ?? null, referralCode, studentId: student?.id ?? null },
    p_customer_snapshot: { name: input.name, phone: input.phone ?? "", address: input.address ?? "", city: input.city ?? "", region: input.region ?? "", country: input.country ?? "", postalCode: input.postalCode ?? "" },
    p_policy_version: HARMONIUM_POLICY_VERSION, p_policy_snapshot: buildPurchasePolicySnapshot(countryCode),
  });
  if (error) {
    console.error("Supabase create_checkout_consent RPC error:", error);
    const code = (error as { code?: string }).code;
    if (code === "42883" || code === "PGRST202" || code === "42P01" || code === "PGRST205") {
      throw new Error("Checkout database tables are not set up yet. Please run supabase_checkout_terms.sql in Supabase SQL Editor.");
    }
    throw new Error("We could not securely save your terms acceptance. Please check your Supabase configuration and try again.");
  }
  return { consentId: data as string, ...pricing };
}

export async function requireCheckoutConsent(consentId: unknown, requireCurrentPolicy = true) {
  if (typeof consentId !== "string" || !/^[0-9a-f-]{36}$/i.test(consentId)) throw new Error("Please accept the purchase terms before starting payment.");
  const { data, error } = await database().from("checkout_policy_acceptances")
    .select("id,order_id,accepted,accepted_at,policy_version,country_code,order_total,currency,checkout_orders!inner(id,customer_email,order_snapshot,customer_snapshot,payment_status,payment_provider,payment_reference)")
    .eq("id", consentId).eq("accepted", true).maybeSingle();
  if (error || !data || (requireCurrentPolicy && data.policy_version !== HARMONIUM_POLICY_VERSION)) throw new Error("A valid current terms acceptance is required before payment.");
  return data;
}

/** The saved order to charge: the amount never comes from the browser. */
export async function requirePayableOrder(consentId: unknown, provider: "razorpay" | "paypal") {
  const consent = (await requireCheckoutConsent(consentId)) as unknown as {
    id: string;
    accepted_at: string;
    order_total: number;
    checkout_orders: { payment_status: string; order_snapshot: OrderSnapshot };
  };
  const { payment_status: status, order_snapshot: snapshot } = consent.checkout_orders;
  if (!snapshot?.items?.length) throw new Error("Your cart is empty.");
  if (status === "paid") throw new Error("This order has already been paid.");
  // The fee belongs to the way of paying that was on the screen when the terms were accepted.
  if (getPayPalFee(snapshot.items, snapshot.discount, provider) !== (snapshot.paypalFee ?? 0)) {
    throw new Error("The payment method changed. Please review the total and accept the terms again.");
  }
  // An accepted offer price stays valid for a day, not for good.
  if (Date.now() - Date.parse(consent.accepted_at) > 86_400_000) {
    throw new Error("Too much time has passed since you accepted the terms. Please review the total and accept them again.");
  }
  const total = Number(consent.order_total);
  if (!(total > 0)) throw new Error("This order has nothing to pay online. Please contact JustPrem.");
  return { consentId: consent.id, total, snapshot };
}

export async function updateCheckoutPayment(consentId: unknown, values: { provider: string; status: string; reference?: string }) {
  const consent = await requireCheckoutConsent(consentId, false) as {
    order_id: string;
    checkout_orders?: {
      customer_email?: string;
      order_snapshot?: { items?: Array<{ id?: string }>; studentId?: string | null };
    };
  };
  const orderId = consent.order_id;
  const db = database();
  const { error } = await db
    .from("checkout_orders")
    .update({ payment_provider: values.provider, payment_status: values.status, payment_reference: values.reference ?? null })
    .eq("id", orderId);
  if (error) throw new Error("Could not update the payment record.");

  // Automatically grant active course enrollment when a paid order includes a course SKU
  if (values.status === "paid" && consent.checkout_orders?.customer_email) {
    const courseIds = (consent.checkout_orders.order_snapshot?.items ?? [])
      .map((item) => item.id)
      .filter((id): id is string => Boolean(id && isCourseProduct(id)));

    if (courseIds.length > 0) {
      let userId = consent.checkout_orders.order_snapshot?.studentId ?? undefined;
      if (!userId) {
        const { data: userLookup } = await db.rpc("get_auth_user_status_by_email", {
          p_email: consent.checkout_orders.customer_email.trim().toLowerCase(),
        });
        userId = Array.isArray(userLookup) ? (userLookup[0] as { user_id?: string } | undefined)?.user_id : undefined;
      }
      if (!userId) console.error("Paid course order has no student account:", orderId);
      if (userId) {
        for (const courseId of courseIds) {
          const { error: enrollmentError } = await db.from("course_enrollments").upsert(
            {
              user_id: userId,
              course_id: courseId,
              status: "active",
              payment_reference: values.reference ?? orderId,
            },
            { onConflict: "user_id,course_id" },
          );
          if (enrollmentError) console.error("Paid course could not be opened:", orderId, enrollmentError);
        }
      }
    }
  }
}
