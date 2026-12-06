import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { calculateOrderPricing } from "@/lib/pricing";
import { requireCheckoutConsent, updateCheckoutPayment } from "@/lib/checkoutConsent";

type CartRequestItem = {
  id: string;
  quantity: number;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to create the Razorpay order.";
}

function getRazorpayClient() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret || keyId.includes("placeholder") || keySecret.includes("placeholder")) {
    throw new Error("Razorpay is not configured. Add valid Razorpay API keys to the server environment.");
  }

  if (!/^rzp_(test|live)_/.test(keyId)) {
    throw new Error("The Razorpay key ID must be a Razorpay key beginning with rzp_test_ or rzp_live_.");
  }

  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function getValidatedItems(items: CartRequestItem[]) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  return items.map((item) => {
    const product = mockHarmoniums.find((harmonium) => harmonium.id === item.id);
    const quantity = Number(item.quantity);

    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error("Your cart contains an invalid item.");
    }

    if (product.availability === "SOLD_OUT") {
      throw new Error(`${product.name} is sold out.`);
    }

    return { product, quantity };
  });
}

export async function POST(request: Request) {
  try {
    const { items, couponCode, consentId } = (await request.json()) as { items?: CartRequestItem[]; couponCode?: string; consentId?: string };
    const consent = await requireCheckoutConsent(consentId);
    const validatedItems = getValidatedItems(items ?? []);
    const pricingItems = validatedItems.map(({ product, quantity }) => ({ priceEUR: product.priceEUR, quantity }));
    const { coupon, total: amount } = calculateOrderPricing(pricingItems, couponCode);
    if (Math.abs(amount - Number(consent.order_total)) > 0.01) throw new Error("Your cart changed after accepting the terms. Please review and accept them again.");
    if (couponCode && !coupon) return NextResponse.json({ error: "That coupon code is not valid." }, { status: 400 });
    const currency = (process.env.RAZORPAY_CURRENCY || "EUR").toUpperCase();

    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new Error("RAZORPAY_CURRENCY must be a three-letter currency code.");
    }

    const order = await getRazorpayClient().orders.create({
      amount: Math.round(amount * 100),
      currency,
      receipt: `jp_${crypto.randomUUID().replaceAll("-", "").slice(0, 32)}`,
      notes: { item_count: String(validatedItems.length), coupon_code: coupon?.code || "", consent_id: consent.id },
    });
    await updateCheckoutPayment(consent.id, { provider: "razorpay", status: "awaiting_payment", reference: order.id });

    return NextResponse.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      coupon,
    });
  } catch (error) {
    console.error("Razorpay order creation error:", error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
