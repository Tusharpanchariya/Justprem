import { createHmac, timingSafeEqual } from "crypto";
import Razorpay from "razorpay";

export function razorpay() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret || keyId.includes("placeholder") || keySecret.includes("placeholder")) {
    throw new Error("Razorpay is not configured. Add valid Razorpay API keys to the server environment.");
  }
  if (!/^rzp_(test|live)_/.test(keyId)) {
    throw new Error("The Razorpay key ID must be a Razorpay key beginning with rzp_test_ or rzp_live_.");
  }
  return { client: new Razorpay({ key_id: keyId, key_secret: keySecret }), keySecret };
}

/** Razorpay signs with HMAC-SHA256, both the payment and its messages to us. */
export function signedByRazorpay(content: string, signature: string, secret: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(content).digest("hex"), "utf8");
  const received = Buffer.from(signature, "utf8");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** The accepted order behind a Razorpay order. */
export async function razorpayConsentId(client: Razorpay, orderId: string) {
  const order = (await client.orders.fetch(orderId)) as unknown as { notes?: Record<string, string> };
  return order.notes?.consent_id ?? null;
}
