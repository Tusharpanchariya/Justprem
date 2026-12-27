import { createClient } from "@supabase/supabase-js";
import { COURSE_META } from "@/data/courseData";

const COURSE_SKU_IDS = new Set<string>([COURSE_META.id, "2-months-bhakti-foundation"]);

export type CheckoutOrderDbRow = {
  id: string;
  customer_name: string | null;
  customer_email: string;
  harmonium_product: string | null;
  referral_code: string | null;
  country_code: string;
  currency: string;
  order_total: number | string;
  payment_status: string;
  payment_provider: string | null;
  payment_reference: string | null;
  created_at: string;
  order_snapshot: {
    items?: Array<{ id?: string; name?: string; quantity?: number; priceEUR?: number }>;
    subtotal?: number;
    deliveryFee?: number;
    discount?: number;
    couponCode?: string | null;
    referralCode?: string | null;
    invoiceEmailSentAt?: string | null;
    invoiceEmailProvider?: string | null;
    invoiceEmailLastError?: string | null;
  } | null;
  customer_snapshot: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    region?: string;
    country?: string;
    postalCode?: string;
  } | null;
};

export type HarmoniumSheetOrderRow = {
  orderId: string;
  createdAt: string;
  paymentStatus: string;
  paymentProvider: string;
  paymentReference: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  harmoniumProduct: string;
  quantity: number;
  subtotalEur: number;
  deliveryFeeEur: number;
  discountEur: number;
  orderTotal: number;
  currency: string;
  couponCode: string;
  referralCode: string;
  fullShippingAddress: string;
  address: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  countryCode: string;
  invoiceEmailStatus: string;
  updatedAt: string;
};

function getServiceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function getGoogleSheetWebhookConfig() {
  const webhookUrl = process.env.GOOGLE_SHEETS_HARMONIUM_WEBHOOK_URL?.trim() || "";
  const secret = process.env.GOOGLE_SHEETS_HARMONIUM_SECRET?.trim() || "";
  const sheetUrl = process.env.GOOGLE_SHEETS_HARMONIUM_SHEET_URL?.trim() || "";
  return {
    configured: Boolean(webhookUrl),
    webhookUrl,
    secret,
    sheetUrl,
  };
}

export function isHarmoniumOrderRow(row: CheckoutOrderDbRow): boolean {
  const items = row.order_snapshot?.items ?? [];
  if (items.length === 0) {
    return Boolean(row.harmonium_product && !/sound of devotion|108 harmonium course/i.test(row.harmonium_product));
  }
  return items.some((item) => !item.id || !COURSE_SKU_IDS.has(item.id));
}

export function mapCheckoutOrderToHarmoniumSheetRow(row: CheckoutOrderDbRow): HarmoniumSheetOrderRow {
  const snapshot = row.order_snapshot ?? {};
  const customer = row.customer_snapshot ?? {};
  const items = (snapshot.items ?? []).filter((item) => !item.id || !COURSE_SKU_IDS.has(item.id));

  const harmoniumProduct =
    items.length > 0
      ? items.map((item) => `${item.name || "Harmonium"} x${item.quantity || 1}`).join(", ")
      : row.harmonium_product || "Harmonium Order";

  const quantity =
    items.length > 0
      ? items.reduce((sum, item) => sum + Number(item.quantity || 1), 0)
      : 1;

  const subtotalEur = Number(
    snapshot.subtotal ?? items.reduce((sum, item) => sum + Number(item.priceEUR || 0) * Number(item.quantity || 1), 0),
  );
  const deliveryFeeEur = Number(snapshot.deliveryFee ?? 0);
  const discountEur = Number(snapshot.discount ?? 0);
  const orderTotal = Number(row.order_total ?? 0);
  const customerName = (customer.name || row.customer_name || "").trim();
  const address = (customer.address || "").trim();
  const city = (customer.city || "").trim();
  const region = (customer.region || "").trim();
  const postalCode = (customer.postalCode || "").trim();
  const country = (customer.country || "").trim();
  const countryCode = (row.country_code || "").trim().toUpperCase();

  const fullShippingAddress = [
    address,
    [city, region, postalCode].filter(Boolean).join(", "),
    country || countryCode,
  ]
    .filter(Boolean)
    .join(" | ");

  let invoiceEmailStatus = "Pending / Not sent";
  if (snapshot.invoiceEmailSentAt) {
    invoiceEmailStatus = `Sent (${snapshot.invoiceEmailProvider || "email"})`;
  } else if (snapshot.invoiceEmailLastError) {
    invoiceEmailStatus = `Failed: ${snapshot.invoiceEmailLastError}`;
  }

  return {
    orderId: row.id,
    createdAt: row.created_at,
    paymentStatus: row.payment_status || "pending",
    paymentProvider: row.payment_provider || "pending",
    paymentReference: row.payment_reference || "",
    customerName,
    customerEmail: row.customer_email,
    phone: (customer.phone || "").trim(),
    harmoniumProduct,
    quantity,
    subtotalEur,
    deliveryFeeEur,
    discountEur,
    orderTotal,
    currency: row.currency || "EUR",
    couponCode: (snapshot.couponCode || "").trim(),
    referralCode: (row.referral_code || snapshot.referralCode || "").trim(),
    fullShippingAddress,
    address,
    city,
    region,
    postalCode,
    country,
    countryCode,
    invoiceEmailStatus,
    updatedAt: new Date().toISOString(),
  };
}

export async function listHarmoniumOrdersFromDb(limit = 500): Promise<HarmoniumSheetOrderRow[]> {
  const db = getServiceDb();
  if (!db) {
    throw new Error("Supabase service credentials are missing.");
  }

  const { data, error } = await db
    .from("checkout_orders")
    .select(
      "id,customer_name,customer_email,harmonium_product,referral_code,country_code,currency,order_total,payment_status,payment_provider,payment_reference,created_at,order_snapshot,customer_snapshot",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to fetch harmonium orders: ${error.message}`);
  }

  return ((data ?? []) as CheckoutOrderDbRow[])
    .filter(isHarmoniumOrderRow)
    .map(mapCheckoutOrderToHarmoniumSheetRow);
}

async function postToGoogleSheetWebhook(payload: Record<string, unknown>, timeoutMs = 4500) {
  const { configured, webhookUrl, secret } = getGoogleSheetWebhookConfig();
  if (!configured) {
    return { skipped: true as const, synced: 0 };
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      secret: secret || undefined,
    }),
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  const text = await response.text();
  let parsed: { ok?: boolean; synced?: number; error?: string } = {};
  try {
    parsed = JSON.parse(text) as typeof parsed;
  } catch {
    // Non-JSON Google Apps Script HTML error page (e.g., permissions wrong)
  }

  if (!response.ok || parsed.ok === false) {
    throw new Error(parsed.error || `Google Sheets webhook returned HTTP ${response.status}`);
  }

  return { skipped: false as const, synced: Number(parsed.synced || 0) };
}

/** Non-blocking real-time sync helper called after checkout/payment/invoice updates. */
export async function syncHarmoniumOrderById(orderId: string) {
  const { configured } = getGoogleSheetWebhookConfig();
  if (!configured || !orderId) return;

  try {
    const db = getServiceDb();
    if (!db) return;

    const { data, error } = await db
      .from("checkout_orders")
      .select(
        "id,customer_name,customer_email,harmonium_product,referral_code,country_code,currency,order_total,payment_status,payment_provider,payment_reference,created_at,order_snapshot,customer_snapshot",
      )
      .eq("id", orderId)
      .maybeSingle();

    if (error || !data) return;
    const row = data as CheckoutOrderDbRow;
    if (!isHarmoniumOrderRow(row)) return;

    await postToGoogleSheetWebhook({
      action: "upsert_orders",
      orders: [mapCheckoutOrderToHarmoniumSheetRow(row)],
    });
  } catch (err) {
    console.warn("Google Sheet sync skipped/failed for order", orderId, err instanceof Error ? err.message : err);
  }
}

export async function syncAllHarmoniumOrdersToGoogleSheet() {
  const orders = await listHarmoniumOrdersFromDb(500);
  const { configured, sheetUrl } = getGoogleSheetWebhookConfig();
  if (!configured) {
    return {
      configured: false,
      totalOrders: orders.length,
      synced: 0,
      sheetUrl,
    };
  }

  // Send chronological oldest-first so appending rows creates clean bottom-up order history
  const chronological = [...orders].reverse();
  const res = await postToGoogleSheetWebhook(
    {
      action: "upsert_orders",
      orders: chronological,
    },
    15_000,
  );

  return {
    configured: true,
    totalOrders: orders.length,
    synced: res.synced || orders.length,
    sheetUrl,
  };
}
