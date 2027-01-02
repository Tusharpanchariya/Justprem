import type { SupabaseClient } from "@supabase/supabase-js";
import { sendWelcome } from "@/lib/academy/access";
import { fulfilPayment, openRecentPaid } from "@/lib/academy/orders";
import { sendWeeklyLetter } from "@/lib/academy/weeklyLetter";
import { paypalRequest } from "@/lib/payments/paypal";
import { razorpay } from "@/lib/payments/razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type Waiting = { id: string; payment_provider: "razorpay" | "paypal"; payment_reference: string; order_total: number; currency: string; checkout_policy_acceptances: { id: string } | { id: string }[] | null };
type PayPalOrder = { status?: string; purchase_units?: { custom_id?: string; payments?: { captures?: { id?: string; status?: string }[] } }[] };

/** The payment behind an order, when the payment company really has the money. */
async function paidReference(order: Waiting, consentId: string) {
  if (order.payment_provider === "paypal") {
    const { ok, data } = await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(order.payment_reference)}`);
    const unit = data.purchase_units?.[0];
    const capture = unit?.payments?.captures?.find((entry) => entry.status === "COMPLETED");
    return ok && data.status === "COMPLETED" && unit?.custom_id === consentId ? (capture?.id ?? null) : null;
  }
  const { items } = (await razorpay().client.orders.fetchPayments(order.payment_reference)) as { items: { id: string; status: string; amount: number | string; currency: string }[] };
  const total = Math.round(Number(order.order_total) * 100);
  return items.find((entry) => entry.status === "captured" && Number(entry.amount) === total && entry.currency === order.currency)?.id ?? null;
}

/** Asks Razorpay and PayPal about orders that were started and never finished here, for example because the buyer closed the page. */
export async function recheckPayments(admin: SupabaseClient) {
  const now = Date.now();
  const { data, error } = await admin
    .from("checkout_orders")
    .select("id,payment_provider,payment_reference,order_total,currency,checkout_policy_acceptances(id)")
    .eq("payment_status", "awaiting_payment")
    .in("payment_provider", ["razorpay", "paypal"])
    .not("payment_reference", "is", null)
    .gte("created_at", new Date(now - 3 * 86_400_000).toISOString())
    .lte("created_at", new Date(now - 3 * 60_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(15);
  if (error) throw new Error(error.message);
  let found = 0;
  for (const order of (data ?? []) as unknown as Waiting[]) {
    const consent = [order.checkout_policy_acceptances].flat()[0];
    if (!consent) continue;
    try {
      const reference = await paidReference(order, consent.id);
      if (!reference) continue;
      await fulfilPayment({ consentId: consent.id, provider: order.payment_provider, reference });
      found += 1;
    } catch (reason) {
      console.error("Payment check:", order.id, reason instanceof Error ? reason.message : reason);
    }
  }
  return found + (await openRecentPaid(admin, new Date(now - 3 * 86_400_000)));
}

/** Open courses of the last days, from a code or the team, whose welcome email is still missing: it goes out here, once. */
async function sendMissingWelcomes(admin: SupabaseClient) {
  const now = Date.now();
  const { data, error } = await admin
    .from("course_enrollments")
    .select("user_id,course_id")
    .eq("status", "active")
    .in("source", ["code", "team"])
    .is("welcome_sent_at", null)
    .gte("enrolled_at", new Date(now - 3 * 86_400_000).toISOString())
    .lte("enrolled_at", new Date(now - 3 * 60_000).toISOString())
    .limit(20);
  if (error) throw new Error(error.message);
  for (const row of data ?? []) await sendWelcome(admin, row.user_id, row.course_id);
}

const EVERY_MS = 3 * 60_000;
let last = 0;

/** Runs along with a normal visit, at most once every three minutes on each server. */
export async function recheckPaymentsNowAndThen() {
  if (Date.now() - last < EVERY_MS) return;
  last = Date.now();
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  // The timer needs CRON_SECRET in the hosting account. Until that is there, a normal visit sends the approved letter on its day.
  await sendWeeklyLetter(admin).catch((error) => console.error("Weekly letter:", error));
  await recheckPayments(admin).catch((error) => console.error("Payment check:", error));
  await sendMissingWelcomes(admin).catch((error) => console.error("Missing welcome emails:", error));
}
